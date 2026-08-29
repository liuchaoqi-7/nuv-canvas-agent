import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { spawn, type ChildProcess } from "node:child_process";

import { AGENT_PROMPT, CANVAS_AGENT_PROTOCOL_VERSION, CANVAS_AGENT_SERVICE, loadConfig, saveConfig, type CanvasAgentConfig, VERSION } from "./config.js";
import { isLoopbackPortListening } from "./local-port.js";
import { toolDescriptions, toolInputSchemas, toolNames, type ToolName } from "./schemas.js";

type CanvasAgentToolResponse = { ok?: boolean; result?: unknown; error?: string };
type CanvasAgentHealth = { ok?: boolean; service?: string; protocolVersion?: number; version?: string };
type CanvasAgentProbe = "compatible" | "replaceable" | "missing" | "occupied";
type CanvasAgentExit = { code: number | null; signal: NodeJS.Signals | null };
type StartedCanvasAgent = { child: ChildProcess; exited: Promise<CanvasAgentExit> };

const CANVAS_AGENT_START_TIMEOUT_MS = 30_000;
const CANVAS_AGENT_PEER_START_GRACE_MS = 5_000;
const CANVAS_AGENT_RESPONSE_LIMIT_BYTES = 64 * 1024;

export async function startMcpServer() {
    const config = await ensureCanvasAgentServer();
    const server = new McpServer({ name: "canvas-agent", version: VERSION }, { instructions: AGENT_PROMPT });
    toolNames.forEach((name) => registerCanvasTool(server, config, name));
    await server.connect(new StdioServerTransport());
}

export async function ensureCanvasAgentServer() {
    let config = loadConfig(true);
    const probe = await probeCanvasAgent(config);
    if (probe === "compatible") return config;
    if (probe === "occupied") throw incompatibleAgentError(config.url);
    if (probe === "replaceable") await stopCanvasAgentProcess(config);

    const started = await startCanvasAgentProcess();
    return waitForCanvasAgent(started);
}

export async function restartCanvasAgentServer(config: CanvasAgentConfig) {
    const probe = await probeCanvasAgent(config);
    if (probe === "occupied") throw incompatibleAgentError(config.url);
    if (probe !== "missing") await stopCanvasAgentProcess(config);
    const stopped = await probeCanvasAgent(config);
    if (stopped === "compatible") return config;
    if (stopped !== "missing") throw incompatibleAgentError(config.url);
    const started = await startCanvasAgentProcess();
    return waitForCanvasAgent(started);
}

export async function reconfigureCanvasAgentServer(currentConfig: CanvasAgentConfig, nextConfig: CanvasAgentConfig) {
    const moving = currentConfig.url !== nextConfig.url;
    if (moving && (await probeCanvasAgent(nextConfig)) !== "missing") throw incompatibleAgentError(nextConfig.url);

    const currentProbe = await probeCanvasAgent(currentConfig);
    if (!moving && currentProbe === "occupied") throw incompatibleAgentError(currentConfig.url);
    const wasRunning = currentProbe === "compatible" || currentProbe === "replaceable";
    if (wasRunning) await stopCanvasAgentProcess(currentConfig);

    if (moving && (await probeCanvasAgent(nextConfig)) !== "missing") {
        if (wasRunning) {
            const restored = await startCanvasAgentProcess();
            await waitForCanvasAgent(restored);
        }
        throw incompatibleAgentError(nextConfig.url);
    }

    try {
        saveConfig(nextConfig);
        const started = await startCanvasAgentProcess();
        return await waitForCanvasAgent(started);
    } catch (error) {
        try {
            await restoreCanvasAgentServer(currentConfig, nextConfig, wasRunning);
        } catch (restoreError) {
            throw new Error(`${errorMessage(error)}；回滚旧 Agent 失败：${errorMessage(restoreError)}`);
        }
        throw error;
    }
}

async function waitForCanvasAgent(started: StartedCanvasAgent) {
    let config = loadConfig(true);
    const deadline = Date.now() + CANVAS_AGENT_START_TIMEOUT_MS;
    while (Date.now() < deadline) {
        const exit = await Promise.race([delay(100).then(() => undefined), started.exited]);
        config = loadConfig(true);
        if (exit) {
            const peerDeadline = Math.min(deadline, Date.now() + CANVAS_AGENT_PEER_START_GRACE_MS);
            while (Date.now() < peerDeadline) {
                const peerProbe = await probeCanvasAgent(config);
                if (peerProbe === "compatible") return config;
                if (peerProbe === "replaceable") throw incompatibleAgentError(config.url);
                await delay(100);
                config = loadConfig(true);
            }
            const finalProbe = await probeCanvasAgent(config);
            if (finalProbe === "compatible") return config;
            if (finalProbe === "occupied" || finalProbe === "replaceable") throw incompatibleAgentError(config.url);
            throw earlyExitError(config.url, exit);
        }
        const nextProbe = await probeCanvasAgent(config);
        if (nextProbe === "compatible") return config;
        if (nextProbe === "occupied") {
            await delay(100);
            config = loadConfig(true);
            const confirmedProbe = await probeCanvasAgent(config);
            if (confirmedProbe === "compatible") return config;
            if (confirmedProbe === "occupied" || confirmedProbe === "replaceable") {
                await terminateStartedCanvasAgent(started);
                throw incompatibleAgentError(config.url);
            }
        } else if (nextProbe === "replaceable") {
            await terminateStartedCanvasAgent(started);
            throw incompatibleAgentError(config.url);
        }
    }
    await terminateStartedCanvasAgent(started);
    throw new Error(`Canvas Agent 启动失败：${config.url} 在 ${CANVAS_AGENT_START_TIMEOUT_MS / 1000} 秒内没有就绪，请运行 nuv-canvas-agent doctor 检查本机环境`);
}

async function probeCanvasAgent(config: CanvasAgentConfig): Promise<CanvasAgentProbe> {
    let res: Response;
    try {
        res = await fetch(`${config.url}/health`, { signal: AbortSignal.timeout(1500) });
    } catch {
        return (await isLoopbackPortListening(config.url)) ? "occupied" : "missing";
    }
    if (!res.ok) return "occupied";
    let body: CanvasAgentHealth;
    try {
        body = (await res.json()) as CanvasAgentHealth;
    } catch {
        return "occupied";
    }
    if (body.service !== CANVAS_AGENT_SERVICE || !body.ok) return "occupied";
    try {
        const authenticated = await fetch(`${config.url}/api/health`, { headers: { "x-canvas-agent-token": config.token }, signal: AbortSignal.timeout(1500) });
        if (!authenticated.ok) return "occupied";
        return body.protocolVersion === CANVAS_AGENT_PROTOCOL_VERSION && body.version === VERSION ? "compatible" : "replaceable";
    } catch {
        return "occupied";
    }
}

async function stopCanvasAgentProcess(config: CanvasAgentConfig) {
    try {
        const response = await fetch(`${config.url}/api/shutdown`, { method: "POST", headers: { "x-canvas-agent-token": config.token }, signal: AbortSignal.timeout(1500) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
        if (await probeCanvasAgent(config) !== "missing") throw error;
        return;
    }
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        if (await probeCanvasAgent(config) === "missing") return;
    }
    throw new Error(`Canvas Agent 停止失败：${config.url} 仍在运行`);
}

function startCanvasAgentProcess() {
    const entrypoint = process.argv[1];
    if (!entrypoint) throw new Error("Canvas Agent 启动失败：找不到本地程序入口");
    const env = { ...process.env };
    delete env.PORT;
    const child = spawn(process.execPath, [...process.execArgv, entrypoint], {
        detached: true,
        stdio: "ignore",
        env,
        windowsHide: true,
    });
    const exited = new Promise<CanvasAgentExit>((resolve) => child.once("exit", (code, signal) => resolve({ code, signal })));
    return new Promise<StartedCanvasAgent>((resolve, reject) => {
        child.once("error", (error) => reject(new Error(`Canvas Agent 子进程启动失败：${error.message}`)));
        child.once("spawn", () => {
            child.unref();
            resolve({ child, exited });
        });
    });
}

async function terminateStartedCanvasAgent(started: StartedCanvasAgent) {
    if (started.child.exitCode !== null || started.child.signalCode !== null) return;
    started.child.kill();
    const exited = await Promise.race([started.exited.then(() => true), delay(1000).then(() => false)]);
    if (exited || started.child.exitCode !== null || started.child.signalCode !== null) return;
    started.child.kill("SIGKILL");
    await Promise.race([started.exited, delay(1000)]);
}

async function restoreCanvasAgentServer(currentConfig: CanvasAgentConfig, nextConfig: CanvasAgentConfig, wasRunning: boolean) {
    const nextProbe = await probeCanvasAgent(nextConfig);
    if (nextProbe === "compatible" || nextProbe === "replaceable") await stopCanvasAgentProcess(nextConfig);
    saveConfig(currentConfig);
    if (!wasRunning) return;

    const currentProbe = await probeCanvasAgent(currentConfig);
    if (currentProbe === "compatible") return;
    if (currentProbe === "occupied") throw incompatibleAgentError(currentConfig.url);
    if (currentProbe === "replaceable") await stopCanvasAgentProcess(currentConfig);
    const restored = await startCanvasAgentProcess();
    await waitForCanvasAgent(restored);
}

function delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function incompatibleAgentError(url: string) {
    return new Error(`Canvas Agent 启动失败：${url} 被旧版 Agent 或其他服务占用；请先确认监听进程，只停止确认属于 Canvas Agent 的进程`);
}

function earlyExitError(url: string, exit: CanvasAgentExit) {
    return new Error(`Canvas Agent 启动失败：子进程提前退出（${exit.signal ? `信号 ${exit.signal}` : `退出码 ${exit.code ?? "未知"}`}），${url} 未就绪`);
}

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}

function registerCanvasTool(server: McpServer, config: CanvasAgentConfig, name: ToolName) {
    const schema = toolInputSchemas[name];
    server.registerTool(name, { description: toolDescriptions[name], inputSchema: schema.shape }, async (input: unknown) => {
        const result = await postCanvasAgentTool(config, name, schema.parse(input));
        return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    });
}

async function postCanvasAgentTool(config: CanvasAgentConfig, name: ToolName, input: unknown) {
    let res: Response;
    try {
        res = await fetch(`${config.url}/api/tools`, { method: "POST", headers: { "content-type": "application/json", "x-canvas-agent-token": config.token }, body: JSON.stringify({ name, input }) });
    } catch (error) {
        throw new Error(`Canvas Agent 连接失败：${errorMessage(error)}`);
    }

    let raw: string;
    try {
        raw = await readBoundedResponse(res);
    } catch (error) {
        throw new Error(`Canvas Agent 响应读取失败：${errorMessage(error)}`);
    }
    if (!raw.trim()) throw new Error(res.ok ? "Canvas Agent 返回了空响应" : `Canvas Agent 请求失败：HTTP ${res.status}`);

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        throw new Error(res.ok ? `Canvas Agent 返回了无法识别的响应（HTTP ${res.status}）` : `Canvas Agent 请求失败：HTTP ${res.status}（响应格式无效）`);
    }
    if (!parsed || typeof parsed !== "object") throw new Error(`Canvas Agent 返回了无法识别的响应（HTTP ${res.status}）`);
    const body = parsed as CanvasAgentToolResponse;
    const responseError = typeof body.error === "string" ? body.error.trim() : "";
    if (!res.ok) throw new Error(responseError || `Canvas Agent 请求失败：HTTP ${res.status}`);
    if (!body.ok) throw new Error(responseError || "Canvas Agent 工具调用失败");
    return body.result;
}

async function readBoundedResponse(res: Response) {
    const declaredLength = Number(res.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > CANVAS_AGENT_RESPONSE_LIMIT_BYTES) throw new Error("Canvas Agent 响应过大");
    if (!res.body) return "";

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let total = 0;
    let text = "";
    while (true) {
        const { done, value } = await reader.read();
        if (done) return text + decoder.decode();
        total += value.byteLength;
        if (total > CANVAS_AGENT_RESPONSE_LIMIT_BYTES) {
            await reader.cancel().catch(() => undefined);
            throw new Error("Canvas Agent 响应过大");
        }
        text += decoder.decode(value, { stream: true });
    }
}
