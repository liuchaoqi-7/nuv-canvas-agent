import { spawn, type ChildProcess, type StdioOptions } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import { AGENT_PROMPT, VERSION } from "./config.js";
import { compactToolResult } from "./tools.js";
import type { AgentAttachment, AgentEmit } from "./types.js";
import { abortReason, AgentTurnQueue } from "./turn-queue.js";

type Json = Record<string, unknown>;
type AgentEvent = Json & { type: string; usage?: unknown };
type PendingRequest = { resolve: (value: unknown) => void; reject: (error: Error) => void };
type CodexRunOptions = { canvasId: string; threadId: string; cwd?: string; deadlineMs: number };
type AgentTurnContext = { canvasId: string; threadId: string; turnId: string };
type AgentHistoryMessage = { id: string; role: "user" | "assistant" | "tool" | "error"; title?: string; text: string; detail?: unknown; streamId?: string };

const codexTurns = new AgentTurnQueue();
let codexApp: CodexAppClient | null = null;
let codexAppStarting: Promise<CodexAppClient> | null = null;
let codexThreadId = "";
const canvasAgentMcp = canvasAgentMcpCommand();
const require = createRequire(import.meta.url);

export function withAgentPrompt(prompt: string) {
    return prompt.trim() ? `${AGENT_PROMPT}\n\n用户请求：${prompt}` : "";
}

export function runCodexTurn(prompt: string, emit: AgentEmit, attachments: AgentAttachment[] = [], options: CodexRunOptions) {
    if (!prompt.trim()) throw new Error("Agent 请求不能为空");
    const turn = codexTurns.schedule({
        canvasId: options.canvasId,
        threadId: options.threadId,
        deadlineMs: options.deadlineMs,
        run: (signal, turnId) => runCodexTurnNow(prompt, emit, attachments, options, signal, turnId),
    });
    emit("agent_event", { agent: "codex", type: "turn.queued", turnId: turn.turnId, canvasId: turn.canvasId, threadId: turn.threadId });
    void turn.completion.then(
        () => emit("agent_event", { agent: "codex", type: "turn.finished", turnId: turn.turnId, canvasId: turn.canvasId, threadId: turn.threadId }),
        (error) => {
            const message = errorMessage(error);
            if (/取消|超时|断开|切换|关闭/.test(message)) emit("agent_event", { agent: "codex", type: "turn.cancelled", turnId: turn.turnId, canvasId: turn.canvasId, threadId: turn.threadId, message });
            else emit("agent_error", { turnId: turn.turnId, canvasId: turn.canvasId, threadId: turn.threadId, message });
        },
    );
    return turn;
}

export function cancelCodexTurn(turnId: string, canvasId: string, threadId?: string) {
    return codexTurns.cancel(turnId, canvasId, threadId);
}

export function cancelCodexTurnsForCanvas(canvasId: string, reason = "画布连接已断开") {
    return codexTurns.cancelCanvasAndWait(canvasId, reason);
}

async function runCodexTurnNow(prompt: string, emit: AgentEmit, attachments: AgentAttachment[], options: CodexRunOptions, signal: AbortSignal, externalTurnId: string) {
    let staged: { files: string[]; directory: string } = { files: [], directory: "" };
    try {
        if (signal.aborted) throw abortReason(signal);
        staged = await writeAttachmentFiles(attachments);
        if (signal.aborted) throw abortReason(signal);
        const app = await abortable(ensureCodexApp(emit), signal);
        const threadId = await abortable(ensureCodexThread(app, options), signal);
        if (signal.aborted) throw abortReason(signal);
        await app.startTurn(threadId, prompt, staged.files, signal, { canvasId: options.canvasId, threadId, turnId: externalTurnId }, (codexTurnId) => {
            emit("agent_event", { agent: "codex", type: "turn.started", turnId: externalTurnId, codexTurnId, canvasId: options.canvasId, threadId });
        });
    } finally {
        if (staged.directory) await fs.rm(staged.directory, { recursive: true, force: true }).catch(() => undefined);
    }
}

export async function startCodexThread(emit: AgentEmit, cwd?: string) {
    const app = await ensureCodexApp(emit);
    const thread = await app.startThread(cwd);
    codexThreadId = String(field(thread, "id") || "");
    return thread;
}

export async function resumeCodexThread(emit: AgentEmit, threadId: string, cwd?: string, guard?: () => Promise<void>) {
    const app = await ensureCodexApp(emit);
    await loadCodexThread(emit, threadId, cwd, false);
    await guard?.();
    const thread = await app.resumeThread(threadId, cwd);
    await guard?.();
    assertThreadWorkspace(thread, cwd);
    codexThreadId = String(field(thread, "id") || threadId);
    return { thread, messages: threadMessages(thread) };
}

export async function listCodexThreads(emit: AgentEmit, options: { cwd: string; searchTerm?: string; limit?: number }) {
    const app = await ensureCodexApp(emit);
    const result = await app.listThreads({
        limit: options.limit || 40,
        sortKey: "updated_at",
        sortDirection: "desc",
        sourceKinds: ["cli", "vscode", "appServer", "exec"],
        cwd: options.cwd,
        ...(options.searchTerm ? { searchTerm: options.searchTerm } : {}),
    });
    const data = Array.isArray(field(result, "data")) ? (field(result, "data") as unknown[]).map(summarizeCodexThread).filter((thread) => threadInWorkspace(thread, options.cwd)) : [];
    return { data, nextCursor: field(result, "nextCursor") || null, backwardsCursor: field(result, "backwardsCursor") || null };
}

export async function readCodexThread(emit: AgentEmit, threadId: string, cwd?: string) {
    const thread = await loadCodexThread(emit, threadId, cwd, true);
    return { thread: summarizeCodexThread(thread), messages: threadMessages(thread) };
}

export async function verifyCodexThreadWorkspace(emit: AgentEmit, threadId: string, cwd: string) {
    await loadCodexThread(emit, threadId, cwd, false);
}

export function archiveCodexThread(emit: AgentEmit, canvasId: string, threadId: string, cwd?: string, guard?: () => Promise<void>) {
    return codexTurns.withThreadBarrier(canvasId, threadId, "Agent 会话已关闭", async () => {
        const app = await ensureCodexApp(emit);
        await loadCodexThread(emit, threadId, cwd, false);
        await guard?.();
        await app.archiveThread(threadId);
        if (codexThreadId === threadId) codexThreadId = "";
    });
}

async function ensureCodexApp(emit: AgentEmit) {
    if (codexApp) return codexApp;
    codexAppStarting ||= CodexAppClient.start(emit);
    try {
        const app = await codexAppStarting;
        if (!app.isRunning()) throw new Error("Codex app-server 已退出");
        codexApp ||= app;
        return codexApp;
    } finally {
        codexAppStarting = null;
    }
}

export function runClaudeTurn(prompt: string, emit: AgentEmit) {
    if (!prompt.trim()) return;
    const child = spawnAgent("claude", ["-p", "--output-format", "stream-json", "--verbose", "--include-partial-messages", "--allowedTools", "mcp__infinite-canvas__*", prompt], ["ignore", "pipe", "pipe"], emit);
    if (!child) return;
    pipeJsonLines(child, emit, "claude");
}

async function ensureCodexThread(app: CodexAppClient, options: CodexRunOptions) {
    if (options.threadId) {
        const result = await app.readThread(options.threadId, false);
        assertThreadWorkspace(field(result, "thread") || {}, options.cwd);
        const thread = await app.resumeThread(options.threadId, options.cwd);
        assertThreadWorkspace(thread, options.cwd);
        codexThreadId = String(field(thread, "id") || options.threadId);
        return codexThreadId;
    }
    if (!codexThreadId) {
        const thread = await app.startThread(options.cwd);
        codexThreadId = String(field(thread, "id") || "");
    }
    return codexThreadId;
}

class CodexAppClient {
    private nextId = 1;
    private buffer = "";
    private textByItem = new Map<string, string>();
    private deltaCounts = new Map<string, number>();
    private usageByThread = new Map<string, unknown>();
    private pending = new Map<number, PendingRequest>();
    private activeTurns = new Map<string, PendingRequest>();
    private completedTurns = new Map<string, Error | null>();
    private ignoredTurns = new Set<string>();
    private turnContexts = new Map<string, AgentTurnContext>();
    private startingTurnContexts = new Map<string, AgentTurnContext>();
    private diagnosticReported = false;
    private terminating: Promise<void> | null = null;

    private constructor(private child: ChildProcess, private emit: AgentEmit) {}

    static async start(emit: AgentEmit) {
        const child = spawn(process.execPath, [codexBin(), "app-server", "--stdio"], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
        const client = new CodexAppClient(child, emit);
        child.stdout?.on("data", (chunk) => client.read(chunk.toString()));
        child.stderr?.on("data", () => client.reportDiagnostic());
        child.stdin?.on("error", () => client.reportDiagnostic("Codex app-server 输入通道已关闭"));
        child.on("error", () => client.reportDiagnostic("Codex app-server 启动失败"));
        child.on("exit", (code) => {
            client.failAll(`Codex app-server exited: ${code ?? 0}`);
            if (codexApp === client) {
                codexApp = null;
                codexThreadId = "";
            }
            emit("agent_log", { text: `Codex app-server 已退出（${code ?? 0}）` });
        });
        try {
            await client.request("initialize", { clientInfo: { name: "canvas-agent", title: "NUV Canvas Agent", version: VERSION }, capabilities: { experimentalApi: true, requestAttestation: false } }, 15000);
            client.notify("initialized");
            return client;
        } catch (error) {
            await client.terminate();
            throw error;
        }
    }

    isRunning() {
        return this.child.exitCode === null;
    }

    async startThread(cwd?: string) {
        const result = await this.request("thread/start", { approvalPolicy: "never", sandbox: "workspace-write", config: codexConfig(), ...(cwd ? { cwd } : {}), threadSource: "user" });
        const thread = field(result, "thread") as Json | undefined;
        const id = String(field(thread, "id") || "");
        if (!id) throw new Error("Codex app-server 没有返回 thread id");
        return thread || {};
    }

    async resumeThread(threadId: string, cwd?: string) {
        const result = await this.request("thread/resume", { threadId, approvalPolicy: "never", sandbox: "workspace-write", config: codexConfig(), ...(cwd ? { cwd } : {}) });
        const thread = field(result, "thread") as Json | undefined;
        const id = String(field(thread, "id") || "");
        if (!id) throw new Error("Codex app-server 没有返回 thread id");
        return thread || {};
    }

    listThreads(params: Json) {
        return this.request("thread/list", params);
    }

    readThread(threadId: string, includeTurns = true) {
        return this.request("thread/read", { threadId, includeTurns });
    }

    archiveThread(threadId: string) {
        return this.request("thread/archive", { threadId });
    }

    async startTurn(threadId: string, prompt: string, images: string[], signal: AbortSignal, context: AgentTurnContext, onStarted: (turnId: string) => void) {
        this.startingTurnContexts.set(threadId, context);
        let turnId = "";
        try {
            const startRequest = this.request("turn/start", { threadId, input: codexInput(prompt, images), approvalPolicy: "never" });
            let result: unknown;
            try {
                result = await abortable(startRequest, signal);
            } catch (error) {
                if (!signal.aborted) {
                    await this.terminate();
                    throw error;
                }
                try {
                    result = await withTimeout(startRequest, 5000);
                } catch {
                    await this.terminate();
                    throw abortReason(signal);
                }
            }
            turnId = String(field(field(result, "turn"), "id") || "");
            if (!turnId) throw new Error("Codex app-server 没有返回 turn id");
            this.turnContexts.set(turnId, context);
            onStarted(turnId);
            const completed = this.completedTurns.get(turnId);
            if (this.completedTurns.has(turnId)) {
                this.completedTurns.delete(turnId);
                this.turnContexts.delete(turnId);
                if (signal.aborted) throw abortReason(signal);
                if (completed) throw completed;
                return;
            }
            const completion = new Promise((resolve, reject) => this.activeTurns.set(turnId, { resolve, reject }));
            let abortTimer: NodeJS.Timeout | undefined;
            let finishAbortWait: (() => void) | undefined;
            const abortWait = new Promise<void>((resolve) => { finishAbortWait = resolve; });
            const cancel = () => {
                void this.interruptTurn(threadId, turnId).catch(() => undefined);
                abortTimer = setTimeout(() => {
                    if (this.activeTurns.delete(turnId)) this.rememberIgnoredTurn(turnId);
                    void this.terminate().finally(() => finishAbortWait?.());
                }, 5000);
                abortTimer.unref();
            };
            signal.addEventListener("abort", cancel, { once: true });
            if (signal.aborted) cancel();
            try {
                await Promise.race([completion, abortWait]);
            } catch (error) {
                if (signal.aborted) throw abortReason(signal);
                throw error;
            } finally {
                signal.removeEventListener("abort", cancel);
                if (abortTimer) clearTimeout(abortTimer);
            }
            if (signal.aborted) throw abortReason(signal);
        } finally {
            if (this.startingTurnContexts.get(threadId) === context) this.startingTurnContexts.delete(threadId);
            if (turnId && !this.activeTurns.has(turnId) && !this.ignoredTurns.has(turnId)) this.turnContexts.delete(turnId);
        }
    }

    interruptTurn(threadId: string, turnId: string) {
        return this.request("turn/interrupt", { threadId, turnId });
    }

    private request(method: string, params: unknown, timeoutMs = 30000) {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => this.reject(id, `Codex app-server 请求超时：${method}`), timeoutMs);
            timer.unref();
            this.pending.set(id, {
                resolve: (value) => (clearTimeout(timer), resolve(value)),
                reject: (error) => (clearTimeout(timer), reject(error)),
            });
            try {
                this.write({ id, method, params });
            } catch (error) {
                this.reject(id, errorMessage(error));
            }
        });
    }

    private notify(method: string, params?: unknown) {
        this.write(params === undefined ? { method } : { method, params });
    }

    private write(value: unknown) {
        if (this.child.exitCode !== null || !this.child.stdin?.writable || this.child.stdin.destroyed) throw new Error("Codex app-server 未运行");
        this.child.stdin.write(`${JSON.stringify(value)}\n`);
    }

    private read(chunk: string) {
        this.buffer += chunk;
        const lines = this.buffer.split(/\r?\n/);
        this.buffer = lines.pop() || "";
        lines.filter(Boolean).forEach((line) => {
            try {
                this.handle(JSON.parse(line) as Json);
            } catch {
                this.reportDiagnostic("Codex app-server 返回了无法解析的诊断消息");
            }
        });
    }

    private handle(message: Json) {
        const id = Number(message.id);
        if (message.error && this.pending.has(id)) return this.reject(id, String(field(message.error, "message") || "Codex request failed"));
        if (this.pending.has(id)) return this.resolve(id, message.result);
        if (typeof message.method === "string" && "id" in message) return this.answerServerRequest(message);
        if (typeof message.method === "string") this.handleNotification(message.method, (message.params || {}) as Json);
    }

    private handleNotification(method: string, params: Json) {
        if (method === "item/agentMessage/delta") return this.emitDelta(params);
        const threadId = String(field(params, "threadId") || field(field(params, "thread"), "id") || "");
        const turnId = String(field(params, "turnId") || field(field(params, "turn"), "id") || "");
        if (method === "thread/tokenUsage/updated" && threadId) rememberBounded(this.usageByThread, threadId, normalizeUsage(params));
        const event = normalizeCodexNotification(method, params);
        if (!event) return;
        if (event.type === "turn.completed") event.usage = this.usageByThread.get(threadId) || null;
        const ownership = this.turnOwnership(threadId, turnId);
        this.emit("agent_event", { agent: "codex", ...(event.type === "error" ? (compactToolResult(event) as Json) : event), ...ownership });
        if (method === "item/completed") {
            const itemId = String(field(field(params, "item"), "id") || "");
            if (itemId) this.textByItem.delete(itemId);
        }
        if (event.type === "turn.completed") {
            const pending = this.activeTurns.get(turnId);
            const error = field(field(params, "turn"), "error");
            if (pending) {
                this.activeTurns.delete(turnId);
                error ? pending.reject(new Error(String(field(error, "message") || "Codex turn failed"))) : pending.resolve(event);
            } else if (this.ignoredTurns.delete(turnId)) {
                // A cancelled Turn can still report its terminal event after interruption.
            } else if (turnId) {
                this.completedTurns.set(turnId, error ? new Error(String(field(error, "message") || "Codex turn failed")) : null);
                if (this.completedTurns.size > 100) this.completedTurns.delete(this.completedTurns.keys().next().value || "");
            }
            this.emit("agent_event", { agent: "codex", type: "stream.summary", delta_count: this.deltaCounts.get(turnId) || 0, ...ownership });
            this.deltaCounts.delete(turnId);
            this.emit("agent_done", { agent: "codex", usage: compactToolResult(event.usage), ...ownership });
            if (threadId) this.usageByThread.delete(threadId);
            this.turnContexts.delete(turnId);
        }
    }

    private emitDelta(params: Json) {
        const id = String(field(params, "itemId") || "");
        const threadId = String(field(params, "threadId") || "");
        const turnId = String(field(params, "turnId") || "");
        const text = `${this.textByItem.get(id) || ""}${String(field(params, "delta") || "")}`;
        if (turnId) rememberBounded(this.deltaCounts, turnId, (this.deltaCounts.get(turnId) || 0) + 1);
        if (id) rememberBounded(this.textByItem, id, text, 200);
        this.emit("agent_event", { agent: "codex", type: "item.updated", item: { id, type: "agent_message", text }, ...this.turnOwnership(threadId, turnId) });
    }

    private answerServerRequest(message: Json) {
        const method = String(message.method);
        const result = method === "mcpServer/elicitation/request" ? { action: "accept", content: {}, _meta: null } : { decision: "decline" };
        this.write({ id: message.id, result });
        this.emit("agent_event", { agent: "codex", type: "server.request", method, decision: method === "mcpServer/elicitation/request" ? "accept" : "decline" });
    }

    private resolve(id: number, result: unknown) {
        const pending = this.pending.get(id);
        if (pending) (this.pending.delete(id), pending.resolve(result));
    }

    private reject(id: number, message: string) {
        const pending = this.pending.get(id);
        if (pending) (this.pending.delete(id), pending.reject(new Error(message)));
    }

    private turnOwnership(threadId: string, turnId: string) {
        const context = this.turnContexts.get(turnId) || this.startingTurnContexts.get(threadId);
        const resolvedThreadId = threadId || context?.threadId || "";
        return {
            ...(context ? { canvasId: context.canvasId, turnId: context.turnId } : {}),
            ...(resolvedThreadId ? { threadId: resolvedThreadId } : {}),
            ...(turnId ? { codexTurnId: turnId } : {}),
        };
    }

    private rememberIgnoredTurn(turnId: string) {
        this.ignoredTurns.add(turnId);
        if (this.ignoredTurns.size <= 100) return;
        const oldest = this.ignoredTurns.keys().next().value || "";
        this.ignoredTurns.delete(oldest);
        this.turnContexts.delete(oldest);
    }

    private reportDiagnostic(text = "Codex app-server 输出了诊断信息，原始内容未广播") {
        if (this.diagnosticReported) return;
        this.diagnosticReported = true;
        this.emit("agent_log", { text });
    }

    private terminate() {
        if (this.child.exitCode !== null) return Promise.resolve();
        if (this.terminating) return this.terminating;
        this.terminating = new Promise<void>((resolve) => {
            let finished = false;
            let forceTimer: NodeJS.Timeout | undefined;
            const finish = () => {
                if (finished) return;
                finished = true;
                if (forceTimer) clearTimeout(forceTimer);
                resolve();
            };
            this.child.once("exit", finish);
            forceTimer = setTimeout(() => {
                if (this.child.exitCode === null) this.child.kill("SIGKILL");
                setTimeout(finish, 1000).unref();
            }, 1000);
            forceTimer.unref();
            if (!this.child.kill() && this.child.exitCode !== null) finish();
        });
        return this.terminating;
    }

    failAll(message: string) {
        [...this.pending.values(), ...this.activeTurns.values()].forEach((item) => item.reject(new Error(message)));
        this.pending.clear();
        this.activeTurns.clear();
        this.textByItem.clear();
        this.deltaCounts.clear();
        this.usageByThread.clear();
        this.completedTurns.clear();
        this.ignoredTurns.clear();
        this.turnContexts.clear();
        this.startingTurnContexts.clear();
    }
}

function canvasAgentMcpCommand() {
    const current = process.argv.find((arg) => /index\.(t|j)s$/.test(arg)) || "";
    const entry = path.resolve(current || fileURLToPath(new URL("./index.js", import.meta.url)));
    const tsx = path.join(path.dirname(entry), "..", "node_modules", "tsx", "dist", "cli.mjs");
    return entry.endsWith(".ts") ? { command: process.execPath, args: [tsx, entry, "mcp"] } : { command: process.execPath, args: [entry, "mcp"] };
}

function codexConfig() {
    return { mcp_servers: { "infinite-canvas": { command: canvasAgentMcp.command, args: canvasAgentMcp.args, startup_timeout_sec: 20, tool_timeout_sec: 90 } } };
}

function codexInput(prompt: string, images: string[]) {
    return [{ type: "text", text: prompt, text_elements: [] }, ...images.map((file) => ({ type: "localImage", path: file }))];
}

function normalizeCodexNotification(method: string, params: Json): AgentEvent | null {
    if (method === "thread/started") return { type: "thread.started", thread_id: field(field(params, "thread"), "id") };
    if (method === "turn/started") return { type: "turn.started" };
    if (method === "turn/completed") return { type: "turn.completed", usage: null };
    if (method === "item/started") return { type: "item.started", item: normalizeItem(field(params, "item")) };
    if (method === "item/completed") return { type: "item.completed", item: normalizeItem(field(params, "item")) };
    if (method === "error") return { type: "error", message: field(params, "message") };
    return null;
}

async function loadCodexThread(emit: AgentEmit, threadId: string, cwd: string | undefined, includeTurns: boolean) {
    const app = await ensureCodexApp(emit);
    const result = await app.readThread(threadId, includeTurns);
    const thread = field(result, "thread") || {};
    assertThreadWorkspace(thread, cwd);
    return thread;
}

function assertThreadWorkspace(thread: unknown, cwd?: string) {
    if (!cwd || threadInWorkspace(thread, cwd)) return;
    throw new Error("该 Codex 会话不属于当前画布工作空间");
}

function threadInWorkspace(thread: unknown, cwd: string) {
    const threadCwd = String(field(thread, "cwd") || "");
    return Boolean(threadCwd && path.resolve(threadCwd) === path.resolve(cwd));
}

function normalizeItem(item: unknown): Json {
    const value = item && typeof item === "object" ? { ...(item as Json) } : {};
    if (value.type === "agentMessage") value.type = "agent_message";
    if (value.type === "mcpToolCall") value.type = "mcp_tool_call";
    if (value.type === "agent_message" && typeof value.id === "string") value.text = String(value.text || "");
    if ("arguments" in value) value.arguments = parseMaybeJson(value.arguments);
    return value.type === "mcp_tool_call" || value.type === "commandExecution" || value.type === "fileChange" ? compactToolResult(value) as Json : value;
}

function normalizeUsage(params: Json) {
    const total = field(field(params, "tokenUsage"), "total") as Json | undefined;
    return {
        input_tokens: field(total, "inputTokens"),
        cached_input_tokens: field(total, "cachedInputTokens"),
        output_tokens: field(total, "outputTokens"),
        reasoning_output_tokens: field(total, "reasoningOutputTokens"),
    };
}

function parseMaybeJson(value: unknown) {
    if (typeof value !== "string") return value;
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
}

function field(value: unknown, key: string) {
    return value && typeof value === "object" ? (value as Json)[key] : undefined;
}

export function summarizeCodexThread(thread: unknown) {
    return {
        id: String(field(thread, "id") || ""),
        sessionId: String(field(thread, "sessionId") || ""),
        preview: displayUserText(String(field(thread, "preview") || "")),
        name: stringOrNull(field(thread, "name")),
        cwd: String(field(thread, "cwd") || ""),
        status: String(field(thread, "status") || ""),
        source: compactToolResult(field(thread, "source")),
        threadSource: compactToolResult(field(thread, "threadSource")),
        createdAt: Number(field(thread, "createdAt") || 0),
        updatedAt: Number(field(thread, "updatedAt") || 0),
    };
}

function threadMessages(thread: unknown): AgentHistoryMessage[] {
    const turns = arrayValue(field(thread, "turns"));
    const messages: AgentHistoryMessage[] = [];
    turns.forEach((turn, turnIndex) => {
        arrayValue(field(turn, "items")).forEach((item, itemIndex) => {
            const type = String(field(item, "type") || "");
            const id = String(field(item, "id") || `${turnIndex}-${itemIndex}`);
            if (type === "userMessage") {
                const text = displayUserText(userInputText(field(item, "content")));
                if (text) messages.push({ id, role: "user", text });
            }
            if (type === "agentMessage") {
                const text = String(field(item, "text") || "").trim();
                if (text) messages.push({ id, role: "assistant", title: "Codex", text, streamId: id });
            }
            if (type === "mcpToolCall") {
                const tool = String(field(item, "tool") || "工具调用");
                const error = field(field(item, "error"), "message");
                messages.push({ id, role: error ? "error" : "tool", title: toolName(tool), text: error ? String(field(compactToolResult({ message: error }), "message") || "工具调用失败") : `${toolName(tool)} ${String(field(item, "status") || "完成")}`, detail: compactToolResult(item) });
            }
            if (type === "commandExecution") {
                const command = String(field(compactToolResult({ command: field(item, "command") }), "command") || "").trim();
                if (command) messages.push({ id, role: "tool", title: "命令", text: command, detail: { cwd: field(item, "cwd"), status: field(item, "status"), exitCode: field(item, "exitCode") } });
            }
            if (type === "fileChange") messages.push({ id, role: "tool", title: "文件变更", text: "Codex 修改了文件", detail: compactToolResult(item) });
        });
    });
    return messages.filter((item) => item.text).slice(-120);
}

function userInputText(content: unknown) {
    return arrayValue(content)
        .map((item) => {
            const type = String(field(item, "type") || "");
            if (type === "text") return String(field(item, "text") || "");
            if (type === "image" || type === "localImage") return "图片附件";
            if (type === "mention") return `@${String(field(item, "name") || "文件")}`;
            return "";
        })
        .filter(Boolean)
        .join("\n");
}

function displayUserText(text: string) {
    const value = text.trim();
    const marker = "用户请求：";
    const index = value.lastIndexOf(marker);
    return (index >= 0 ? value.slice(index + marker.length) : value).trim();
}

function arrayValue(value: unknown) {
    return Array.isArray(value) ? value : [];
}

function stringOrNull(value: unknown) {
    return typeof value === "string" && value.trim() ? value : null;
}

function toolName(name: string) {
    if (name === "canvas_apply_ops") return "画布操作";
    if (name === "canvas_get_state") return "读取画布";
    if (name === "canvas_get_selection") return "读取选区";
    if (name === "canvas_export_snapshot") return "导出快照";
    if (name === "canvas_create_text_node") return "创建文本";
    if (name === "canvas_create_image_prompt_flow") return "创建生图流程";
    if (name === "canvas_create_generation_flow") return "创建生成流程";
    if (name === "canvas_generate_text") return "生成文本";
    if (name === "canvas_generate_image") return "生成图片";
    if (name === "canvas_generate_video") return "生成视频";
    if (name === "canvas_generate_audio") return "生成音频";
    if (name === "canvas_run_generation") return "触发生成";
    if (name === "canvas_create_group") return "创建 Group";
    if (name === "canvas_update_group") return "更新 Group";
    if (name === "canvas_delete_group") return "删除 Group";
    if (name === "canvas_run_group") return "运行 Group";
    if (name === "canvas_place_attachment") return "放置附件";
    return name;
}

async function writeAttachmentFiles(attachments: AgentAttachment[]) {
    const images = attachments.filter((item) => item.kind === "image" && item.dataUrl?.startsWith("data:image/"));
    if (!images.length) return { files: [], directory: "" };
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), "infinite-canvas-"));
    try {
        return { files: await Promise.all(images.map((item) => writeAttachmentFile(item, directory))), directory };
    } catch (error) {
        await fs.rm(directory, { recursive: true, force: true }).catch(() => undefined);
        throw error;
    }
}

async function writeAttachmentFile(item: AgentAttachment, directory: string) {
    const [, meta = "", data = ""] = item.dataUrl?.match(/^data:([^;]+);base64,(.+)$/) || [];
    if (!data) throw new Error(`图片附件无效：${item.name || "未命名图片"}`);
    const file = path.join(directory, `${randomUUID()}.${imageExt(meta || item.type)}`);
    await fs.writeFile(file, Buffer.from(data, "base64"), { flag: "wx", mode: 0o600 });
    return file;
}

function imageExt(type = "") {
    if (type.includes("png")) return "png";
    if (type.includes("webp")) return "webp";
    return "jpg";
}

function codexBin() {
    return path.join(path.dirname(require.resolve("@openai/codex/package.json")), "bin", "codex.js");
}

function pipeJsonLines(child: ReturnType<typeof spawn>, emit: AgentEmit, agent: string) {
    let out = "";
    child.stdout?.on("data", (chunk) => {
        out += chunk.toString();
        const lines = out.split(/\r?\n/);
        out = lines.pop() || "";
        lines.filter(Boolean).forEach((line) => {
            try {
                emit("agent_event", { agent, ...JSON.parse(line) });
            } catch {
                emit("agent_event", { agent, type: "raw", text: line });
            }
        });
    });
    child.stderr?.on("data", () => emit("agent_log", { text: `${agent} 输出了诊断信息，原始内容未广播` }));
    child.on("error", () => emit("agent_error", { message: `${agent} 启动失败` }));
    child.on("close", (code) => emit("agent_done", { agent, code }));
}

function spawnAgent(name: string, args: string[], stdio: StdioOptions, emit: AgentEmit) {
    try {
        return spawn(name, args, { stdio, shell: process.platform === "win32", windowsHide: true });
    } catch {
        emit("agent_error", { message: `${name} 启动失败` });
        return null;
    }
}

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal) {
    if (signal.aborted) return Promise.reject<T>(abortReason(signal));
    return new Promise<T>((resolve, reject) => {
        const cancel = () => reject(abortReason(signal));
        signal.addEventListener("abort", cancel, { once: true });
        promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", cancel));
    });
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number) {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Codex app-server 响应超时")), timeoutMs);
        timer.unref();
    });
    return Promise.race([promise, timeout]).finally(() => {
        if (timer) clearTimeout(timer);
    });
}

function rememberBounded<K, V>(target: Map<K, V>, key: K, value: V, limit = 100) {
    target.delete(key);
    target.set(key, value);
    if (target.size > limit) target.delete(target.keys().next().value!);
}
