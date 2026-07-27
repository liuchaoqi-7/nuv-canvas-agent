import express, { type NextFunction, type Request, type Response } from "express";

import { CANVAS_AGENT_PROTOCOL_VERSION, CANVAS_AGENT_SERVICE, DEFAULT_PORT, ensureCanvasWorkspace, loadConfig, parseCanvasAgentPort, saveConfig, updateCanvasWorkspace, VERSION, type CanvasAgentConfig } from "./config.js";
import { CanvasSession, MAX_CANVAS_STATE_BYTES } from "./canvas-session.js";
import { archiveCodexThread, cancelCodexTurn, cancelCodexTurnsForCanvas, listCodexThreads, readCodexThread, resumeCodexThread, runCodexTurn, startCodexThread, summarizeCodexThread, verifyCodexThreadWorkspace, withAgentPrompt } from "./agents.js";
import { agentAttachmentsSchema } from "./schemas.js";
import { AgentThreadOperationQueue } from "./turn-queue.js";
import type { AgentEmit } from "./types.js";

export function startHttpServer() {
    const config = loadConfig(true);
    const port = parseCanvasAgentPort(process.env.PORT) || parseCanvasAgentPort(config.url.match(/:(\d+)$/)?.[1]) || DEFAULT_PORT;
    config.url = `http://127.0.0.1:${port}`;

    const session = new CanvasSession({ onCanvasDisconnected: (canvasId, reason) => cancelCodexTurnsForCanvas(canvasId, reason) });
    const threadOperations = new AgentThreadOperationQueue();
    const emit = (type: string, payload: unknown) => session.emitAll(type, payload);
    const app = express();
    app.disable("x-powered-by");
    app.use((req, res, next) => {
        const url = requestUrl(req, config);
        if (!setCors(req, res, url, config)) return void res.status(403).json({ ok: false, error: "origin not allowed" });
        if (req.method === "OPTIONS") return void res.json({});
        if ((req.method === "GET" && url.pathname === "/health") || validToken(req, config.token)) return next();
        res.status(401).json({ ok: false, error: "invalid token" });
    });
    app.use(["/canvas/state", "/canvas/result"], express.json({ limit: MAX_CANVAS_STATE_BYTES }));
    app.use(express.json({ limit: "30mb" }));
    app.get("/health", (_req, res) => res.json({ ...session.health(), service: CANVAS_AGENT_SERVICE, protocolVersion: CANVAS_AGENT_PROTOCOL_VERSION, version: VERSION }));
    app.get("/api/health", (_req, res) => res.json({ ok: true, service: CANVAS_AGENT_SERVICE, protocolVersion: CANVAS_AGENT_PROTOCOL_VERSION }));
    app.post("/api/shutdown", (_req, res) => {
        res.json({ ok: true });
        setTimeout(() => process.exit(0), 50);
    });
    app.get("/events", (req, res) => {
        if (protocolVersion(req) !== CANVAS_AGENT_PROTOCOL_VERSION) return void res.status(409).json({ ok: false, error: "Canvas Agent 协议版本不兼容" });
        session.openEvents(requestUrl(req, config), res);
    });
    app.post("/canvas/state", (req, res) => {
        if (protocolVersion(req) !== CANVAS_AGENT_PROTOCOL_VERSION) return void res.status(409).json({ ok: false, error: "Canvas Agent 协议版本不兼容" });
        const clientId = String(req.query.clientId || "");
        const epoch = connectionEpoch(req);
        if (!session.hasActiveClient(clientId, epoch)) return void res.status(409).json({ ok: false, error: "当前画布连接不匹配" });
        try {
            const result = session.updateState(req.body, clientId, epoch, stateSequence(req));
            res.json({ ok: true, ...result });
        } catch (error) {
            res.status(400).json({ ok: false, error: errorMessage(error) });
        }
    });
    app.post("/canvas/result", (req, res) => {
        if (protocolVersion(req) !== CANVAS_AGENT_PROTOCOL_VERSION) return void res.status(409).json({ ok: false, error: "Canvas Agent 协议版本不兼容" });
        const clientId = String(req.query.clientId || "");
        const epoch = connectionEpoch(req);
        if (!session.hasActiveClient(clientId, epoch)) return void res.status(409).json({ ok: false, error: "当前画布连接不匹配" });
        try {
            session.resolveResult(req.body, clientId, epoch, stateSequence(req));
            res.json({ ok: true });
        } catch (error) {
            res.status(409).json({ ok: false, error: errorMessage(error) });
        }
    });
    app.post("/api/tools", route(async (req, res) => res.json({ ok: true, result: await session.callTool(req.body?.name, req.body?.input || {}) })));
    app.get("/agent/codex/workspace", (req, res) => {
        const workspace = ensureCanvasWorkspace(config, String(req.query.canvasId || ""));
        res.json({ ok: true, workspace });
    });
    app.get("/agent/codex/threads", route(async (req, res) => {
        const canvasId = String(req.query.canvasId || "");
        await requireAgentCanvasConnection(req, session, canvasId);
        const result = await threadOperations.run(canvasId, async () => {
            await requireAgentCanvasConnection(req, session, canvasId);
            const workspace = ensureCanvasWorkspace(config, canvasId);
            const threads = await listCodexThreads(emit, { cwd: workspace.workspacePath, searchTerm: String(req.query.searchTerm || "") });
            await requireAgentCanvasConnection(req, session, canvasId);
            return { workspace, ...threads };
        });
        res.json({ ok: true, ...result });
    }));
    app.post("/agent/codex/threads/new", route(async (req, res) => {
        const canvasId = String(req.body?.canvasId || "");
        await requireAgentCanvasConnection(req, session, canvasId);
        const result = await threadOperations.run(canvasId, async () => {
            await requireAgentCanvasConnection(req, session, canvasId);
            const workspace = ensureCanvasWorkspace(config, canvasId);
            const thread = await startCodexThread(emit, workspace.workspacePath);
            const activeThreadId = String((thread as Record<string, unknown>).id || "");
            try {
                await requireAgentCanvasConnection(req, session, canvasId);
                updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId });
                return { workspace: { ...workspace, activeThreadId }, thread: summarizeCodexThread(thread), messages: [] };
            } catch (error) {
                await cleanupCreatedThread(config, emit, workspace.canvasId, workspace.workspacePath, activeThreadId);
                throw error;
            }
        });
        res.json({ ok: true, ...result });
    }));
    app.get("/agent/codex/threads/:threadId", route(async (req, res) => {
        const canvasId = String(req.query.canvasId || "");
        await requireAgentCanvasConnection(req, session, canvasId);
        const threadId = routeParam(req.params.threadId);
        const result = await threadOperations.run(canvasId, async () => {
            await requireAgentCanvasConnection(req, session, canvasId);
            const workspace = ensureCanvasWorkspace(config, canvasId);
            const thread = await readCodexThread(emit, threadId, workspace.workspacePath);
            await requireAgentCanvasConnection(req, session, canvasId);
            return { workspace, ...thread };
        });
        res.json({ ok: true, ...result });
    }));
    app.post("/agent/codex/threads/:threadId/resume", route(async (req, res) => {
        const canvasId = String(req.body?.canvasId || "");
        await requireAgentCanvasConnection(req, session, canvasId);
        const threadId = routeParam(req.params.threadId);
        const result = await threadOperations.run(canvasId, async () => {
            await requireAgentCanvasConnection(req, session, canvasId);
            const workspace = ensureCanvasWorkspace(config, canvasId);
            const resumed = await resumeCodexThread(emit, threadId, workspace.workspacePath, () => requireAgentCanvasConnection(req, session, canvasId));
            await requireAgentCanvasConnection(req, session, canvasId);
            updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId: threadId });
            return { workspace: { ...workspace, activeThreadId: threadId }, ...resumed };
        });
        res.json({ ok: true, ...result });
    }));
    app.post("/agent/codex/threads/:threadId/delete", route(async (req, res) => {
        const canvasId = String(req.body?.canvasId || "");
        await requireAgentCanvasConnection(req, session, canvasId);
        const threadId = routeParam(req.params.threadId);
        await threadOperations.run(canvasId, async () => {
            await requireAgentCanvasConnection(req, session, canvasId);
            const workspace = ensureCanvasWorkspace(config, canvasId);
            await archiveCodexThread(emit, workspace.canvasId, threadId, workspace.workspacePath, () => requireAgentCanvasConnection(req, session, canvasId));
            const current = ensureCanvasWorkspace(config, canvasId);
            if (current.activeThreadId === threadId) updateCanvasWorkspace(config, current.canvasId, { activeThreadId: undefined });
            await requireAgentCanvasConnection(req, session, canvasId);
        });
        res.json({ ok: true });
    }));
    app.post("/agent/codex/turn", route(async (req, res) => {
        const attachments = agentAttachmentsSchema.safeParse(req.body?.attachments ?? []);
        if (!attachments.success) return void res.status(400).json({ ok: false, error: "Agent 附件格式不正确" });
        const prompt = withAgentPrompt(String(req.body?.prompt || ""));
        if (!prompt) return void res.status(400).json({ ok: false, error: "Agent 请求不能为空" });
        const canvasId = String(req.body?.canvasId || "");
        await requireAgentCanvasConnection(req, session, canvasId);
        const result = await threadOperations.run(canvasId, async () => {
            await requireAgentCanvasConnection(req, session, canvasId);
            const workspace = ensureCanvasWorkspace(config, canvasId);
            let threadId = String(req.body?.threadId || workspace.activeThreadId || "");
            let createdThreadId = "";
            try {
                if (!threadId) {
                    const thread = await startCodexThread(emit, workspace.workspacePath);
                    threadId = String((thread as Record<string, unknown>).id || "");
                    createdThreadId = threadId;
                } else if (threadId !== workspace.activeThreadId) {
                    await verifyCodexThreadWorkspace(emit, threadId, workspace.workspacePath);
                }
                await requireAgentCanvasConnection(req, session, canvasId);
                if (threadId !== workspace.activeThreadId) updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId: threadId });
                const deadlineMs = agentDeadlineMs(req.body?.deadlineMs);
                const turn = runCodexTurn(prompt, emit, attachments.data, { canvasId: workspace.canvasId, threadId, cwd: workspace.workspacePath, deadlineMs });
                return { threadId, turnId: turn.turnId, deadlineAt: turn.deadlineAt };
            } catch (error) {
                if (createdThreadId) await cleanupCreatedThread(config, emit, workspace.canvasId, workspace.workspacePath, createdThreadId);
                throw error;
            }
        });
        res.json({ ok: true, ...result });
    }));
    app.post("/agent/codex/turn/:turnId/cancel", route(async (req, res) => {
        const canvasId = String(req.body?.canvasId || "");
        await requireAgentCanvasConnection(req, session, canvasId);
        const workspace = ensureCanvasWorkspace(config, canvasId);
        const threadId = String(req.body?.threadId || "");
        const cancelled = cancelCodexTurn(routeParam(req.params.turnId), workspace.canvasId, threadId || undefined);
        if (!cancelled) return void res.status(404).json({ ok: false, error: "Agent Turn 不存在或不属于当前画布" });
        res.json({ ok: true });
    }));
    app.use((_req, res) => res.status(404).json({ ok: false, error: "not found" }));
    app.use((error: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
        const status = error.type === "entity.too.large" ? 413 : error.status && error.status >= 400 && error.status < 500 ? error.status : 500;
        res.status(status).json({ ok: false, error: error.message });
    });

    return app.listen(port, "127.0.0.1", () => {
        saveConfig(config);
        console.log("NUV Canvas Agent");
        console.log(`Local URL: ${config.url}`);
        console.log(`Connect token: ${config.token}`);
        console.log(`Codex MCP: codex mcp add infinite-canvas -- npx -y nuv-canvas-agent@${VERSION} mcp`);
    });
}

function route(handler: (req: Request, res: Response) => Promise<unknown>) {
    return (req: Request, res: Response, next: NextFunction) => void handler(req, res).catch(next);
}

function routeParam(value: string | string[]) {
    return Array.isArray(value) ? value[0] || "" : value;
}

function requestUrl(req: Request, config: CanvasAgentConfig) {
    return new URL(req.originalUrl || req.url || "/", config.url);
}

function setCors(req: Request, res: Response, url: URL, config: CanvasAgentConfig) {
    const origin = req.headers.origin;
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
    res.setHeader("Access-Control-Allow-Headers", "content-type,x-canvas-agent-token,x-canvas-agent-protocol-version,x-canvas-agent-client-id,x-canvas-agent-connection-epoch,x-canvas-agent-state-sequence");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Private-Network", "true");
    if (!origin || req.method === "OPTIONS" || (req.method === "GET" && url.pathname === "/health")) return true;
    config.origins ||= [];
    if (validToken(req, config.token) && config.origins.length === 0) {
        config.origins = [origin];
        saveConfig(config);
    }
    res.setHeader("Vary", "Origin");
    return config.origins.includes(origin);
}

function validToken(req: Request, token: string) {
    const header = req.headers["x-canvas-agent-token"];
    return header === token || (Array.isArray(header) && header.includes(token));
}

function protocolVersion(req: Request) {
    const header = req.headers["x-canvas-agent-protocol-version"];
    return Number(Array.isArray(header) ? header[0] : header);
}

function connectionEpoch(req: Request) {
    const header = req.headers["x-canvas-agent-connection-epoch"];
    return String(Array.isArray(header) ? header[0] || "" : header || "");
}

function stateSequence(req: Request) {
    const header = req.headers["x-canvas-agent-state-sequence"];
    const value = Array.isArray(header) ? header[0] : header;
    return typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : Number.NaN;
}

function agentClientId(req: Request) {
    const header = req.headers["x-canvas-agent-client-id"];
    return String(Array.isArray(header) ? header[0] || "" : header || "");
}

async function requireAgentCanvasConnection(req: Request, session: CanvasSession, canvasId: string) {
    if (protocolVersion(req) !== CANVAS_AGENT_PROTOCOL_VERSION) throw Object.assign(new Error("Canvas Agent 协议版本不兼容"), { status: 409 });
    try {
        await session.requireActiveCanvasConnection(canvasId, agentClientId(req), connectionEpoch(req));
    } catch (error) {
        throw Object.assign(new Error(errorMessage(error)), { status: 409 });
    }
}

async function cleanupCreatedThread(config: CanvasAgentConfig, emit: AgentEmit, canvasId: string, workspacePath: string, threadId: string) {
    if (!threadId) return;
    await archiveCodexThread(emit, canvasId, threadId, workspacePath).catch(() => undefined);
    try {
        const current = ensureCanvasWorkspace(config, canvasId);
        if (current.activeThreadId === threadId) updateCanvasWorkspace(config, canvasId, { activeThreadId: undefined });
    } catch {}
}

function agentDeadlineMs(value: unknown) {
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? Math.min(30 * 60_000, Math.max(10_000, Math.trunc(parsed))) : 10 * 60_000;
}

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}
