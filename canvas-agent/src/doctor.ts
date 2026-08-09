import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { CANVAS_AGENT_PORT_ENV, CANVAS_AGENT_PROTOCOL_VERSION, CANVAS_AGENT_SERVICE, CONFIG_FILE, DEFAULT_PORT, loadConfig, parseCanvasAgentPort, VERSION, type CanvasAgentConfig } from "./config.js";
import { isLoopbackPortListening } from "./local-port.js";

type CheckStatus = "ok" | "warn" | "error";
type DoctorCheck = { id: string; label: string; status: CheckStatus; message: string; details?: Record<string, unknown> };
type DoctorOptions = { json: boolean; origin?: string; help: boolean; errors: string[] };
type CanvasAgentHealth = { ok?: boolean; service?: string; protocolVersion?: number; version?: string; hasCanvas?: boolean; clients?: number };
type CommandResult = { ok: boolean; stdout: string; code?: number; timedOut?: boolean };

const PACKAGE_NAME = "nuv-canvas-agent";
const require = createRequire(import.meta.url);

export async function runDoctor(args: string[]) {
    const options = parseOptions(args);
    if (options.help) {
        printHelp();
        return 0;
    }
    if (options.errors.length) {
        const report = doctorReport(options, options.errors.map((message, index) => ({ id: `argument-${index + 1}`, label: "命令参数", status: "error" as const, message })));
        printReport(report, options.json);
        return 1;
    }

    const hasConfig = fs.existsSync(CONFIG_FILE);
    const checks: DoctorCheck[] = [checkNodeVersion()];
    const loaded = checkConfig();
    checks.push(loaded.check, checkPortEnvironment(hasConfig ? loaded.config : undefined));

    const [npxCheck, registryCheck, agentResult, codexChecks] = await Promise.all([
        checkNpx(),
        checkNpmRegistry(),
        checkCanvasAgent(loaded.config),
        checkCodex(),
    ]);
    checks.push(npxCheck, registryCheck, agentResult.check, checkOrigin(loaded.config, options.origin), checkCanvasConnection(agentResult.health), ...codexChecks);

    const report = doctorReport(options, checks);
    printReport(report, options.json);
    return report.ok ? 0 : 1;
}

function checkNodeVersion(): DoctorCheck {
    const major = Number(process.versions.node.split(".")[0]);
    return major >= 18
        ? { id: "node", label: "Node.js", status: "ok", message: `${process.versions.node}（要求 >=18）` }
        : { id: "node", label: "Node.js", status: "error", message: `${process.versions.node} 不受支持，请升级到 Node.js 18 或更高版本` };
}

function checkPortEnvironment(config?: CanvasAgentConfig): DoctorCheck {
    const dedicatedValue = process.env[CANVAS_AGENT_PORT_ENV]?.trim();
    const genericValue = process.env.PORT?.trim();
    const dedicatedPort = parseCanvasAgentPort(dedicatedValue);
    const configuredPort = parseCanvasAgentPort(config?.url.match(/:(\d+)$/)?.[1]);
    const ignoredGeneric = genericValue ? `；通用 PORT=${genericValue} 已忽略` : "";
    if (dedicatedValue && !dedicatedPort) {
        return { id: "port-env", label: "Agent 端口环境", status: "error", message: `${CANVAS_AGENT_PORT_ENV} 必须是 1-65535 的端口号${ignoredGeneric}`, details: { configuredUrl: config?.url } };
    }
    if (dedicatedPort && configuredPort && dedicatedPort !== configuredPort) {
        return {
            id: "port-env",
            label: "Agent 端口环境",
            status: "warn",
            message: `已有配置 ${config?.url} 优先；${CANVAS_AGENT_PORT_ENV} 只在首次创建配置时生效${ignoredGeneric}`,
            details: { configuredUrl: config?.url, requestedPort: dedicatedPort },
        };
    }
    if (dedicatedPort) {
        return { id: "port-env", label: "Agent 端口环境", status: genericValue ? "warn" : "ok", message: `${CANVAS_AGENT_PORT_ENV}=${dedicatedPort}${config ? " 与当前配置一致" : " 将用于首次创建配置"}${ignoredGeneric}`, details: { configuredUrl: config?.url, requestedPort: dedicatedPort } };
    }
    return { id: "port-env", label: "Agent 端口环境", status: genericValue ? "warn" : "ok", message: `${config ? `使用配置地址 ${config.url}` : `未设置 ${CANVAS_AGENT_PORT_ENV}，首次启动将使用默认端口 ${DEFAULT_PORT}`}${ignoredGeneric}`, details: { configuredUrl: config?.url } };
}

async function checkNpx(): Promise<DoctorCheck> {
    const command = process.platform === "win32" ? "npx.cmd" : "npx";
    const result = await runCommand(command, ["--version"]);
    if (!result.ok) {
        return { id: "npx", label: "npx", status: "error", message: result.timedOut ? "npx 响应超时，请检查 Node/npm 安装" : "PATH 中未找到可用的 npx 命令，请重新安装 Node.js/npm 并重启 Codex" };
    }
    return { id: "npx", label: "npx", status: "ok", message: `${firstLine(result.stdout)} 可用` };
}

function checkConfig(): { check: DoctorCheck; config?: CanvasAgentConfig } {
    if (!fs.existsSync(CONFIG_FILE)) {
        const port = parseCanvasAgentPort(process.env[CANVAS_AGENT_PORT_ENV]) || DEFAULT_PORT;
        return {
            check: { id: "config", label: "Agent 配置", status: "warn", message: `尚未创建；首次启动 Agent 时会创建 ${CONFIG_FILE}` },
            config: { url: `http://127.0.0.1:${port}`, token: "" },
        };
    }
    try {
        const config = loadConfig();
        if (config.origins !== undefined && (!Array.isArray(config.origins) || config.origins.some((origin) => typeof origin !== "string" || !origin))) {
            return { check: { id: "config", label: "Agent 配置", status: "error", message: `Canvas Agent 配置文件损坏：${CONFIG_FILE}` } };
        }
        return {
            check: {
                id: "config",
                label: "Agent 配置",
                status: "ok",
                message: `${CONFIG_FILE} 可读取`,
                details: { url: config.url, originCount: validOrigins(config).length },
            },
            config,
        };
    } catch (error) {
        return { check: { id: "config", label: "Agent 配置", status: "error", message: errorMessage(error) } };
    }
}

async function checkNpmRegistry(): Promise<DoctorCheck> {
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    const registry = await runCommand(npm, ["config", "get", "registry"]);
    if (!registry.ok || !validRegistryUrl(registry.stdout.trim())) {
        return { id: "npm", label: "npm registry", status: "error", message: "无法读取 npm registry 配置，请检查 Node/npm 安装" };
    }
    const registryUrl = registry.stdout.trim();
    const exact = await runCommand(npm, ["view", `${PACKAGE_NAME}@${VERSION}`, "version", "--json"], 12_000);
    if (!exact.ok) {
        return {
            id: "npm",
            label: "npm registry",
            status: "error",
            message: `${registryUrl} 中不存在 ${PACKAGE_NAME}@${VERSION}，固定版本无法安装`,
            details: { registry: registryUrl, expectedVersion: VERSION },
        };
    }
    const publishedVersion = parseNpmVersion(exact.stdout);
    if (publishedVersion !== VERSION) {
        return { id: "npm", label: "npm registry", status: "error", message: "npm registry 返回了不匹配的固定版本", details: { registry: registryUrl, expectedVersion: VERSION, publishedVersion } };
    }
    const latest = await runCommand(npm, ["view", PACKAGE_NAME, "version", "--json"], 12_000);
    const latestVersion = latest.ok ? parseNpmVersion(latest.stdout) : "";
    return {
        id: "npm",
        label: "npm registry",
        status: "ok",
        message: `${registryUrl} 可用，已发布 ${PACKAGE_NAME}@${VERSION}${latestVersion && latestVersion !== VERSION ? `，latest 为 ${latestVersion}` : ""}`,
        details: { registry: registryUrl, publishedVersion: VERSION, ...(latestVersion ? { latestVersion } : {}) },
    };
}

async function checkCanvasAgent(config?: CanvasAgentConfig): Promise<{ check: DoctorCheck; health?: CanvasAgentHealth }> {
    const url = config?.url || `http://127.0.0.1:${DEFAULT_PORT}`;
    let response: Response;
    try {
        response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(2000) });
    } catch {
        if (await isLoopbackPortListening(url)) {
            return { check: { id: "agent", label: "本地 Agent", status: "error", message: `${url} 端口存在监听进程，但 Canvas Agent 健康检查无法访问；按未知占用处理且不会自动停止`, details: { url, portListening: true } } };
        }
        return { check: { id: "agent", label: "本地 Agent", status: "error", message: `${url} 未运行，请先启动 Canvas Agent`, details: { url, portListening: false } } };
    }
    let health: CanvasAgentHealth;
    try {
        health = (await response.json()) as CanvasAgentHealth;
    } catch {
        return { check: { id: "agent", label: "本地 Agent", status: "error", message: `${url} 返回的不是 Canvas Agent；该端口可能被其他程序占用`, details: { url, httpStatus: response.status } } };
    }
    if (!response.ok || !health.ok || health.service !== CANVAS_AGENT_SERVICE) {
        return { check: { id: "agent", label: "本地 Agent", status: "error", message: `${url} 不是兼容的 NUV Canvas Agent；请确认端口监听进程`, details: { url, httpStatus: response.status, service: health.service } }, health };
    }
    if (health.protocolVersion !== CANVAS_AGENT_PROTOCOL_VERSION) {
        return {
            check: {
                id: "agent",
                label: "本地 Agent",
                status: "error",
                message: `协议不兼容：运行中为 v${health.protocolVersion ?? "未知"}，当前要求 v${CANVAS_AGENT_PROTOCOL_VERSION}`,
                details: { url, runningVersion: health.version, runningProtocolVersion: health.protocolVersion, expectedProtocolVersion: CANVAS_AGENT_PROTOCOL_VERSION },
            },
            health,
        };
    }
    if (config?.token) {
        try {
            const authenticated = await fetch(`${url}/api/health`, { headers: { "x-canvas-agent-token": config.token }, signal: AbortSignal.timeout(2000) });
            if (!authenticated.ok) {
                return { check: { id: "agent", label: "本地 Agent", status: "error", message: "运行中的 Agent 与本机配置 token 不匹配；请确认是否启动了其他用户或旧配置的 Agent", details: { url, httpStatus: authenticated.status } }, health };
            }
        } catch {
            return { check: { id: "agent", label: "本地 Agent", status: "error", message: "公开健康检查成功，但认证健康检查失败", details: { url } }, health };
        }
    }
    if (!health.version) {
        return { check: { id: "agent", label: "本地 Agent", status: "error", message: "运行中的 Agent 未报告版本，可能是旧版进程；请确认端口监听进程", details: { url } }, health };
    }
    if (health.version !== VERSION) {
        return { check: { id: "agent", label: "本地 Agent", status: "error", message: `运行中版本为 ${health.version}，当前命令版本为 ${VERSION}；请停止旧 Agent 后重新启动`, details: { url, runningVersion: health.version, expectedVersion: VERSION } }, health };
    }
    return { check: { id: "agent", label: "本地 Agent", status: "ok", message: `${url} 正常，协议 v${CANVAS_AGENT_PROTOCOL_VERSION}，版本 ${health.version}`, details: { url, version: health.version, protocolVersion: health.protocolVersion } }, health };
}

function checkOrigin(config: CanvasAgentConfig | undefined, originInput?: string): DoctorCheck {
    let expectedOrigin: string | undefined;
    if (originInput) {
        try {
            const url = new URL(originInput);
            if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.origin === "null") throw new Error();
            expectedOrigin = url.origin;
        } catch {
            return { id: "origin", label: "网页 Origin", status: "error", message: `--origin 不是有效的 HTTP(S) 网页地址：${originInput}` };
        }
    }
    const origins = validOrigins(config);
    if (!origins.length) {
        return {
            id: "origin",
            label: "网页 Origin",
            status: "warn",
            message: expectedOrigin ? `尚未绑定；该网页首次使用正确 token 连接后会绑定 ${expectedOrigin}` : "尚未绑定；首次网页连接会绑定当前网页 Origin",
            details: { requestedOrigin: expectedOrigin, boundOrigins: [] },
        };
    }
    if (expectedOrigin && !origins.includes(expectedOrigin)) {
        return {
            id: "origin",
            label: "网页 Origin",
            status: "error",
            message: `${expectedOrigin} 与当前绑定不一致；doctor 只读，请通过新版插件重新打开受支持的 NUV 站点`,
            details: { requestedOrigin: expectedOrigin, boundOrigins: origins },
        };
    }
    return {
        id: "origin",
        label: "网页 Origin",
        status: "ok",
        message: expectedOrigin ? `${expectedOrigin} 已获允许` : `已绑定 ${origins.join(", ")}`,
        details: { requestedOrigin: expectedOrigin, boundOrigins: origins },
    };
}

function checkCanvasConnection(health?: CanvasAgentHealth): DoctorCheck {
    if (!health?.ok || health.service !== CANVAS_AGENT_SERVICE || health.protocolVersion !== CANVAS_AGENT_PROTOCOL_VERSION) {
        return { id: "canvas", label: "网页连接", status: "warn", message: "无法在 Agent 服务异常时检查网页连接" };
    }
    const clients = Number(health.clients || 0);
    if (health.hasCanvas && clients > 0) return { id: "canvas", label: "网页连接", status: "ok", message: `已有 ${clients} 个网页连接并完成画布状态同步`, details: { clients, hasCanvas: true } };
    if (clients > 0) return { id: "canvas", label: "网页连接", status: "warn", message: "网页已连接，但尚未提交画布状态", details: { clients, hasCanvas: false } };
    return { id: "canvas", label: "网页连接", status: "warn", message: "Agent 正常，但当前没有已连接的画布", details: { clients: 0, hasCanvas: false } };
}

async function checkCodex(): Promise<DoctorCheck[]> {
    const cliCommand = process.platform === "win32" ? "codex.cmd" : "codex";
    const cli = await runCommand(cliCommand, ["--version"]);
    let cliCheck: DoctorCheck;
    if (!cli.ok) {
        cliCheck = { id: "codex-cli", label: "Codex CLI", status: "warn", message: "PATH 中未找到可用的 codex 命令；Codex App 插件安装命令将不可用" };
    } else {
        const plugins = await runCommand(cliCommand, ["plugin", "--help"]);
        cliCheck = plugins.ok
            ? { id: "codex-cli", label: "Codex CLI", status: "ok", message: `${firstLine(cli.stdout)}，支持 plugin 命令` }
            : { id: "codex-cli", label: "Codex CLI", status: "warn", message: `${firstLine(cli.stdout)} 不支持 plugin 命令，请更新 Codex App/CLI` };
    }

    try {
        const packageFile = require.resolve("@openai/codex/package.json");
        const packageVersion = String((JSON.parse(fs.readFileSync(packageFile, "utf8")) as { version?: string }).version || "未知");
        const bin = path.join(path.dirname(packageFile), "bin", "codex.js");
        const appServer = await runCommand(process.execPath, [bin, "app-server", "--help"]);
        return [
            cliCheck,
            appServer.ok
                ? { id: "codex-app-server", label: "Codex app-server", status: "ok", message: `内置 @openai/codex ${packageVersion} 可启动 app-server` }
                : { id: "codex-app-server", label: "Codex app-server", status: "error", message: `内置 @openai/codex ${packageVersion} 无法启动 app-server，请重新安装 Canvas Agent` },
        ];
    } catch {
        return [cliCheck, { id: "codex-app-server", label: "Codex app-server", status: "error", message: "缺少内置 @openai/codex，请重新安装 Canvas Agent" }];
    }
}

function parseOptions(args: string[]): DoctorOptions {
    const options: DoctorOptions = { json: false, help: false, errors: [] };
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

function doctorReport(options: DoctorOptions, checks: DoctorCheck[]) {
    return {
        ok: !checks.some((check) => check.status === "error"),
        package: PACKAGE_NAME,
        version: VERSION,
        protocolVersion: CANVAS_AGENT_PROTOCOL_VERSION,
        requestedOrigin: options.origin,
        checks,
    };
}

function printReport(report: ReturnType<typeof doctorReport>, json: boolean) {
    if (json) {
        console.log(JSON.stringify(report, null, 2));
        return;
    }
    console.log(`NUV Canvas Agent doctor ${report.version}`);
    for (const check of report.checks) {
        const mark = check.status === "ok" ? "OK" : check.status === "warn" ? "WARN" : "FAIL";
        console.log(`[${mark}] ${check.label}: ${check.message}`);
    }
    const failed = report.checks.filter((check) => check.status === "error").length;
    const warnings = report.checks.filter((check) => check.status === "warn").length;
    console.log(failed ? `诊断失败：${failed} 项错误，${warnings} 项提示` : `诊断完成：没有错误${warnings ? `，${warnings} 项提示` : ""}`);
}

function printHelp() {
    console.log(`用法：nuv-canvas-agent doctor [--origin <网页地址>] [--json]\n\n只读检查 Node.js、npx/PATH、npm registry、专用端口环境、本地配置、Agent 服务、网页 Origin、画布连接和 Codex app-server。`);
}

function validOrigins(config?: CanvasAgentConfig) {
    return Array.isArray(config?.origins) ? config.origins.filter((origin): origin is string => typeof origin === "string" && Boolean(origin)) : [];
}

function validRegistryUrl(value: string) {
    try {
        return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
        return false;
    }
}

function parseNpmVersion(value: string) {
    let version = "";
    try {
        const parsed = JSON.parse(value) as unknown;
        version = typeof parsed === "string" ? parsed : "";
    } catch {
        version = value.trim();
    }
    return /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version) ? version : "";
}

function runCommand(command: string, args: string[], timeoutMs = 8000): Promise<CommandResult> {
    return new Promise((resolve) => {
        let stdout = "";
        let finished = false;
        let timer: NodeJS.Timeout | undefined;
        const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
        const finish = (result: CommandResult) => {
            if (finished) return;
            finished = true;
            if (timer) clearTimeout(timer);
            resolve(result);
        };
        child.stdout.on("data", (chunk) => {
            if (stdout.length < 8192) stdout += chunk.toString();
        });
        child.once("error", () => finish({ ok: false, stdout }));
        child.once("close", (code) => finish({ ok: code === 0, stdout, code: code ?? undefined }));
        timer = setTimeout(() => {
            child.kill();
            finish({ ok: false, stdout, timedOut: true });
        }, timeoutMs);
        timer.unref();
    });
}

function firstLine(value: string) {
    return value.trim().split(/\r?\n/, 1)[0] || "codex";
}

function errorMessage(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}
