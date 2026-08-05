import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { spawn } from "node:child_process";

import { AGENT_PROMPT, CANVAS_AGENT_PROTOCOL_VERSION, CANVAS_AGENT_SERVICE, loadConfig, type CanvasAgentConfig, VERSION } from "./config.js";
import { toolDescriptions, toolInputSchemas, toolNames, type ToolName } from "./schemas.js";

type CanvasAgentToolResponse = { ok?: boolean; result?: unknown; error?: string };
type CanvasAgentHealth = { ok?: boolean; service?: string; protocolVersion?: number; version?: string };
type CanvasAgentProbe = "compatible" | "replaceable" | "missing" | "occupied";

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

    await startCanvasAgentProcess();
    return waitForCanvasAgent();
}

export async function restartCanvasAgentServer(config: CanvasAgentConfig) {
    const probe = await probeCanvasAgent(config);
    if (probe === "occupied") throw incompatibleAgentError(config.url);
    if (probe !== "missing") await stopCanvasAgentProcess(config);
    const stopped = await probeCanvasAgent(config);
    if (stopped === "compatible") return config;
    if (stopped !== "missing") throw incompatibleAgentError(config.url);
    await startCanvasAgentProcess();
    return waitForCanvasAgent();
}

async function waitForCanvasAgent() {
    let config = loadConfig(true);
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        config = loadConfig(true);
        const nextProbe = await probeCanvasAgent(config);
        if (nextProbe === "compatible") return config;
        if (nextProbe === "occupied") throw incompatibleAgentError(config.url);
    }
    throw new Error(`Canvas Agent 启动失败：${config.url} 在 5 秒内没有就绪`);
}

async function probeCanvasAgent(config: CanvasAgentConfig): Promise<CanvasAgentProbe> {
    let res: Response;
    try {
        res = await fetch(`${config.url}/health`, { signal: AbortSignal.timeout(1500) });
    } catch {
        return "missing";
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
    const child = spawn(process.execPath, [...process.execArgv, entrypoint], {
        detached: true,
        stdio: "ignore",
        env: process.env,
        windowsHide: true,
    });
    return new Promise<void>((resolve, reject) => {
        child.once("error", reject);
        child.once("spawn", () => {
            child.unref();
            resolve();
        });
    });
}

function incompatibleAgentError(url: string) {
    return new Error(`Canvas Agent 启动失败：${url} 被旧版 Agent 或其他服务占用，请停止该进程后重试`);
}

function registerCanvasTool(server: McpServer, config: CanvasAgentConfig, name: ToolName) {
    const schema = toolInputSchemas[name];
    server.registerTool(name, { description: toolDescriptions[name], inputSchema: schema.shape }, async (input: unknown) => {
        const result = await postCanvasAgentTool(config, name, schema.parse(input));
        return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    });
}

async function postCanvasAgentTool(config: CanvasAgentConfig, name: ToolName, input: unknown) {
    const res = await fetch(`${config.url}/api/tools`, { method: "POST", headers: { "content-type": "application/json", "x-canvas-agent-token": config.token }, body: JSON.stringify({ name, input }) });
    const body = (await res.json()) as CanvasAgentToolResponse;
    if (!body.ok) throw new Error(body.error || "tool call failed");
    return body.result;
}
