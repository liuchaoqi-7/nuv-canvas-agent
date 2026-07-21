import express, { type NextFunction, type Request, type Response } from "express";

import { CANVAS_AGENT_PROTOCOL_VERSION, CANVAS_AGENT_SERVICE, DEFAULT_PORT, ensureCanvasWorkspace, loadConfig, parseCanvasAgentPort, saveConfig, updateCanvasWorkspace, VERSION, type CanvasAgentConfig } from "./config.js";
import { CanvasSession, MAX_CANVAS_STATE_BYTES } from "./canvas-session.js";
import { archiveCodexThread, listCodexThreads, readCodexThread, resumeCodexThread, runCodexTurn, startCodexThread, summarizeCodexThread, verifyCodexThreadWorkspace, withAgentPrompt } from "./agents.js";
import type { AgentAttachment } from "./types.js";

export function startHttpServer() {
    const config = loadConfig(true);
    const port = parseCanvasAgentPort(process.env.PORT) || parseCanvasAgentPort(config.url.match(/:(\d+)$/)?.[1]) || DEFAULT_PORT;
    config.url = `http://127.0.0.1:${port}`;

    const session = new CanvasSession();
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
            session.updateState(req.body, clientId, epoch);
            res.json({ ok: true });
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
            session.resolveResult(req.body, clientId, epoch);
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
        const workspace = ensureCanvasWorkspace(config, String(req.query.canvasId || ""));
        const result = await listCodexThreads(emit, { cwd: workspace.workspacePath, searchTerm: String(req.query.searchTerm || "") });
        res.json({ ok: true, workspace, ...result });
    }));
    app.post("/agent/codex/threads/new", route(async (req, res) => {
        const workspace = ensureCanvasWorkspace(config, String(req.body?.canvasId || ""));
        const thread = await startCodexThread(emit, workspace.workspacePath);
        const activeThreadId = String((thread as Record<string, unknown>).id || "");
        updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId });
        res.json({ ok: true, workspace: { ...workspace, activeThreadId }, thread: summarizeCodexThread(thread), messages: [] });
    }));
    app.get("/agent/codex/threads/:threadId", route(async (req, res) => {
        const workspace = ensureCanvasWorkspace(config, String(req.query.canvasId || ""));
        const threadId = routeParam(req.params.threadId);
        res.json({ ok: true, workspace, ...(await readCodexThread(emit, threadId, workspace.workspacePath)) });
    }));
    app.post("/agent/codex/threads/:threadId/resume", route(async (req, res) => {
        const workspace = ensureCanvasWorkspace(config, String(req.body?.canvasId || ""));
        const threadId = routeParam(req.params.threadId);
        const result = await resumeCodexThread(emit, threadId, workspace.workspacePath);
        updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId: threadId });
        res.json({ ok: true, workspace: { ...workspace, activeThreadId: threadId }, ...result });
    }));
    app.post("/agent/codex/threads/:threadId/delete", route(async (req, res) => {
        const workspace = ensureCanvasWorkspace(config, String(req.body?.canvasId || ""));
        const threadId = routeParam(req.params.threadId);
        await archiveCodexThread(emit, threadId, workspace.workspacePath);
        if (workspace.activeThreadId === threadId) updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId: undefined });
        res.json({ ok: true });
    }));
    app.post("/agent/codex/turn", route(async (req, res) => {
        const attachments = Array.isArray(req.body?.attachments) ? (req.body.attachments as AgentAttachment[]) : [];
        const workspace = ensureCanvasWorkspace(config, String(req.body?.canvasId || ""));
        let threadId = String(req.body?.threadId || workspace.activeThreadId || "");
        if (!threadId) {
            const thread = await startCodexThread(emit, workspace.workspacePath);
            threadId = String((thread as Record<string, unknown>).id || "");
            updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId: threadId });
        } else if (threadId !== workspace.activeThreadId) {
            await verifyCodexThreadWorkspace(emit, threadId, workspace.workspacePath);
            updateCanvasWorkspace(config, workspace.canvasId, { activeThreadId: threadId });
        }
        void runCodexTurn(withAgentPrompt(String(req.body?.prompt || "")), emit, attachments, { threadId, cwd: workspace.workspacePath });
        res.json({ ok: true, threadId });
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
    res.setHeader("Access-Control-Allow-Headers", "content-type,x-canvas-agent-token,x-canvas-agent-protocol-version,x-canvas-agent-connection-epoch");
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

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}
