import { loadConfig, saveConfig, VERSION } from "./config.js";
import { ensureCanvasAgentServer, restartCanvasAgentServer } from "./mcp-server.js";

type RepairOptions = { origin?: string; json: boolean; help: boolean; errors: string[] };

export async function runRepair(args: string[]) {
    const options = parseOptions(args);
    if (options.help) {
        console.log("Usage: nuv-canvas-agent repair --origin <NUV Canvas origin> [--json]");
        return 0;
    }
    if (options.errors.length || !options.origin) return fail(options, options.errors[0] || "repair 需要 --origin");
    let origin: string;
    try {
        origin = repairableOrigin(options.origin);
    } catch (error) {
        return fail(options, errorMessage(error));
    }

    try {
        const config = loadConfig(true);
        const repaired = config.origins?.length !== 1 || config.origins[0] !== origin;
        if (repaired) {
            config.origins = [origin];
            saveConfig(config);
        }
        if (repaired) await restartCanvasAgentServer(config);
        else await ensureCanvasAgentServer();
        const report = { ok: true, version: VERSION, origin, repaired, agent: "ready" };
        console.log(options.json ? JSON.stringify(report, null, 2) : `Canvas Agent ${VERSION} 已就绪；网页 Origin ${repaired ? "已重绑为" : "保持为"} ${origin}`);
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
        else options.errors.push(`未知参数：${arg}`);
    }
    return options;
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
