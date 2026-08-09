import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const DEFAULT_PORT = 17371;
export const CANVAS_AGENT_PORT_ENV = "NUV_CANVAS_AGENT_PORT";
export const CANVAS_AGENT_SERVICE = "infinite-canvas-agent";
export const CANVAS_AGENT_PROTOCOL_VERSION = 2;
export const CONFIG_DIR = path.join(os.homedir(), ".infinite-canvas");
export const CONFIG_FILE = path.join(CONFIG_DIR, "canvas-agent.json");
export const WORKSPACE_ROOT = path.join(CONFIG_DIR, "codex-workspaces");
export const VERSION = readPackageVersion();
export const AGENT_PROMPT = "你正在帮助用户操作 NUV Canvas 网页画布。需要改动画布时优先使用已配置的 infinite-canvas MCP 工具：先 canvas_get_state 读取当前画布，再根据任务使用 canvas_create_text_node、canvas_generate_text、canvas_generate_image、canvas_generate_video、canvas_generate_audio、canvas_create_generation_flow、canvas_run_generation、canvas_update_node、canvas_connect_nodes 等通用工具；普通文本、图片和视频素材使用 resource 节点，执行 AI 任务的目标使用 generation 节点，纯资源节点只能向下游输出。Group 可用 canvas_create_group、canvas_update_group、canvas_delete_group、canvas_run_group 管理和运行，删除 Group 只删除容器并保留节点；聊天附件从画布快照 attachments 读取 id 和 kind，再用 canvas_place_attachment 放入同类型节点或创建对应素材节点。复杂批量改动再用 canvas_apply_ops，新增节点必须声明 purpose，删除连线可用 delete_connections。生成能力内置在 text/image/video/audio 节点 metadata.generationMode 中，不要创建独立配置节点。需要生成内容时直接调用对应生成工具，不要绑定特定业务场景。不要模拟鼠标点击，不要要求用户手动复制 JSON。";

export type CanvasWorkspaceConfig = { workspacePath: string; activeThreadId?: string; pinnedThreadIds?: string[] };
export type CanvasAgentConfig = { url: string; token: string; origins?: string[]; canvases?: Record<string, CanvasWorkspaceConfig> };

export function loadConfig(create = false): CanvasAgentConfig {
    if (!fs.existsSync(CONFIG_FILE)) {
        const config = newConfig();
        return create ? createConfig(config) : config;
    }
    try {
        return parseConfig(fs.readFileSync(CONFIG_FILE, "utf8"));
    } catch {
        throw new Error(`Canvas Agent 配置文件损坏：${CONFIG_FILE}`);
    }
}

export function saveConfig(config: CanvasAgentConfig) {
    const validated = validateConfig(config);
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
    const tempFile = configTempFile();
    try {
        fs.writeFileSync(tempFile, JSON.stringify(validated, null, 2), { mode: 0o600 });
        fs.renameSync(tempFile, CONFIG_FILE);
        fs.chmodSync(CONFIG_FILE, 0o600);
    } finally {
        fs.rmSync(tempFile, { force: true });
    }
}

export function ensureCanvasWorkspace(config: CanvasAgentConfig, canvasId: string) {
    const id = safeSegment(canvasId || "default");
    config.canvases ||= {};
    const current = config.canvases[id];
    if (current?.workspacePath) {
        const workspacePath = canvasWorkspacePath(current.workspacePath);
        return { canvasId: id, ...current, workspacePath };
    }
    const workspacePath = canvasWorkspacePath(path.join(WORKSPACE_ROOT, id));
    config.canvases[id] = { workspacePath };
    saveConfig(config);
    return { canvasId: id, workspacePath };
}

export function updateCanvasWorkspace(config: CanvasAgentConfig, canvasId: string, patch: Partial<CanvasWorkspaceConfig>) {
    const current = ensureCanvasWorkspace(config, canvasId);
    const workspacePath = patch.workspacePath ? canvasWorkspacePath(patch.workspacePath) : current.workspacePath;
    const next = { ...current, ...patch, workspacePath };
    config.canvases ||= {};
    config.canvases[current.canvasId] = { workspacePath: next.workspacePath, activeThreadId: next.activeThreadId, pinnedThreadIds: next.pinnedThreadIds };
    saveConfig(config);
    return { canvasId: current.canvasId, ...config.canvases[current.canvasId] };
}

function resolveWorkspacePath(value: string) {
    if (value === "~") return os.homedir();
    if (value.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
    return path.resolve(value);
}

function canvasWorkspacePath(value: string) {
    const resolved = resolveWorkspacePath(value);
    assertWithinWorkspace(path.resolve(WORKSPACE_ROOT), resolved);
    fs.mkdirSync(WORKSPACE_ROOT, { recursive: true });
    if (fs.lstatSync(WORKSPACE_ROOT).isSymbolicLink()) throw new Error("Canvas 工作空间路径超出允许目录");
    const realRoot = fs.realpathSync(WORKSPACE_ROOT);
    assertWithinWorkspace(realRoot, fs.realpathSync(nearestExisting(resolved)));
    fs.mkdirSync(resolved, { recursive: true });
    const realPath = fs.realpathSync(resolved);
    assertWithinWorkspace(realRoot, realPath);
    return realPath;
}

function safeSegment(value: string) {
    if (!/^[a-zA-Z0-9._-]{1,120}$/.test(value) || value === "." || value === "..") throw new Error("Canvas ID 不合法");
    return value;
}

function newConfig(): CanvasAgentConfig {
    return { url: `http://127.0.0.1:${parseCanvasAgentPort(process.env[CANVAS_AGENT_PORT_ENV]) || DEFAULT_PORT}`, token: crypto.randomBytes(18).toString("hex") };
}

function createConfig(config: CanvasAgentConfig) {
    const validated = validateConfig(config);
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
    const tempFile = configTempFile();
    try {
        fs.writeFileSync(tempFile, JSON.stringify(validated, null, 2), { mode: 0o600 });
        try {
            fs.linkSync(tempFile, CONFIG_FILE);
            fs.chmodSync(CONFIG_FILE, 0o600);
            return validated;
        } catch (error) {
            if (!isFileExistsError(error)) throw error;
            return parseConfig(fs.readFileSync(CONFIG_FILE, "utf8"));
        }
    } finally {
        fs.rmSync(tempFile, { force: true });
    }
}

function parseConfig(raw: string): CanvasAgentConfig {
    return validateConfig(JSON.parse(raw) as Partial<CanvasAgentConfig>);
}

function validateConfig(config: Partial<CanvasAgentConfig>) {
    if (!config || typeof config.url !== "string" || typeof config.token !== "string" || !config.token) throw new Error("配置缺少 url 或 token");
    return { ...config, url: normalizeCanvasAgentUrl(config.url), token: config.token } as CanvasAgentConfig;
}

export function normalizeCanvasAgentUrl(value: string) {
    const input = value.trim();
    try {
        const url = new URL(input);
        const authority = input.slice(input.indexOf("//") + 2).split(/[/?#]/, 1)[0];
        const portMatch = authority.match(/:(\d+)$/);
        const host = portMatch ? authority.slice(0, -portMatch[0].length).toLowerCase() : "";
        const port = parseCanvasAgentPort(portMatch?.[1]);
        if (url.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(host) || !port || url.username || url.password || url.pathname !== "/" || url.search || url.hash) throw new Error();
        return `http://${host}:${port}`;
    } catch {
        throw new Error("本地 Agent 地址必须是带有效端口的 http loopback 地址");
    }
}

export function parseCanvasAgentPort(value: unknown) {
    const text = String(value || "");
    const port = /^\d+$/.test(text) ? Number(text) : Number.NaN;
    return Number.isInteger(port) && port >= 1 && port <= 65_535 ? port : undefined;
}

function nearestExisting(value: string) {
    let current = value;
    while (!fs.existsSync(current)) {
        const parent = path.dirname(current);
        if (parent === current) throw new Error("Canvas 工作空间路径超出允许目录");
        current = parent;
    }
    return current;
}

function assertWithinWorkspace(root: string, target: string) {
    const relative = path.relative(root, target);
    if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) throw new Error("Canvas 工作空间路径超出允许目录");
}

function configTempFile() {
    return path.join(CONFIG_DIR, `.canvas-agent-${process.pid}-${crypto.randomBytes(6).toString("hex")}.tmp`);
}

function isFileExistsError(error: unknown) {
    return Boolean(error && typeof error === "object" && "code" in error && error.code === "EEXIST");
}

function readPackageVersion() {
    try {
        const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version?: string };
        return pkg.version || "0.0.0";
    } catch {
        return "0.0.0";
    }
}
