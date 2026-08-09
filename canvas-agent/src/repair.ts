import { loadConfig, normalizeCanvasAgentUrl, parseCanvasAgentPort, VERSION } from "./config.js";
import { ensureCanvasAgentServer, reconfigureCanvasAgentServer } from "./mcp-server.js";

type RepairOptions = { origin?: string; port?: number; json: boolean; help: boolean; errors: string[] };

export async function runRepair(args: string[]) {
    const options = parseOptions(args);
    if (options.help) {
        console.log("Usage: nuv-canvas-agent repair [--origin <NUV Canvas origin>] [--port <1-65535>] [--json]");
        return 0;
    }
    if (options.errors.length || (!options.origin && !options.port)) return fail(options, options.errors[0] || "repair 需要 --origin 或 --port");
    let origin: string | undefined;
    if (options.origin) {
        try {
            origin = repairableOrigin(options.origin);
        } catch (error) {
            return fail(options, errorMessage(error));
        }
    }

    try {
        const config = loadConfig(true);
        const nextConfig = { ...config };
        const originRepaired = Boolean(origin && (config.origins?.length !== 1 || config.origins[0] !== origin));
        const nextUrl = options.port ? withPort(config.url, options.port) : config.url;
        const portRepaired = nextUrl !== config.url;
        if (originRepaired) nextConfig.origins = [origin!];
        if (portRepaired) nextConfig.url = nextUrl;
        const repaired = originRepaired || portRepaired;
        if (repaired) await reconfigureCanvasAgentServer(config, nextConfig);
        else await ensureCanvasAgentServer();
        const report = { ok: true, version: VERSION, ...(origin ? { origin } : {}), port: parseCanvasAgentPort(nextConfig.url.match(/:(\d+)$/)?.[1]), repaired, originRepaired, portRepaired, agent: "ready" };
        const details = [origin ? `网页 Origin ${originRepaired ? "已重绑为" : "保持为"} ${origin}` : "", options.port ? `本地端口${portRepaired ? "已修改为" : "保持为"} ${options.port}` : ""].filter(Boolean).join("；");
        console.log(options.json ? JSON.stringify(report, null, 2) : `Canvas Agent ${VERSION} 已就绪；${details}`);
        return 0;
    } catch (error) {
        return fail(options, errorMessage(error));
    }
}

function parseOptions(args: string[]): RepairOptions {
    const options: RepairOptions = { json: false, help: false, errors: [] };
    for (let index = 0; index < args.length; index += 1) {
        const arg = args[index];
        if (arg === "--json") options.json = true;
        else if (arg === "--help" || arg === "-h") options.help = true;
        else if (arg === "--origin") {
            const value = args[index + 1];
            if (!value || value.startsWith("--")) options.errors.push("--origin 需要网页地址");
            else {
                options.origin = value;
                index += 1;
            }
        } else if (arg.startsWith("--origin=")) options.origin = arg.slice("--origin=".length);
        else if (arg === "--port") {
            const value = args[index + 1];
            if (!value || value.startsWith("--")) options.errors.push("--port 需要 1-65535 的端口号");
            else {
                setPort(options, value);
                index += 1;
            }
        } else if (arg.startsWith("--port=")) setPort(options, arg.slice("--port=".length));
        else options.errors.push(`未知参数：${arg}`);
    }
    return options;
}

function setPort(options: RepairOptions, value: string) {
    const port = parseCanvasAgentPort(value);
    if (port) options.port = port;
    else options.errors.push("--port 需要 1-65535 的端口号");
}

function withPort(value: string, port: number) {
    const url = new URL(value);
    return normalizeCanvasAgentUrl(`${url.protocol}//${url.hostname}:${port}`);
}

function repairableOrigin(input: string) {
    let url: URL;
    try {
        url = new URL(input);
    } catch {
        throw new Error("--origin 不是有效的网页地址");
    }
    const hostname = url.hostname.toLowerCase();
    const nuvHost = hostname === "nuvhub.vip" || /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.nuvhub\.vip$/.test(hostname);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
    if (url.username || url.password || url.origin === "null" || (nuvHost && (url.protocol !== "https:" || Boolean(url.port))) || (loopback && url.protocol !== "http:") || (!nuvHost && !loopback)) {
        throw new Error("Origin 修复只允许 NUV HTTPS 站点或本机开发地址");
    }
    return url.origin;
}

function fail(options: RepairOptions, error: string) {
    console.error(options.json ? JSON.stringify({ ok: false, version: VERSION, error }, null, 2) : `Canvas Agent 修复失败：${error}`);
    return 1;
}

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}
