export const name = "nuv-studio-harness";
export const inject = ["mcpManager"];

const DEFAULT_ENDPOINT = "https://nuvhub.vip/mcp";
const SERVER_NAME = "nuv-studio";
const CREDENTIAL_KEY = "mcp-client/nuv-studio";
const CLIENT_ID = "nuv-harness-public";
const SCOPE = "canvas:read canvas:write canvas:run";
const text = (zh, en) => ({ "zh-cn": zh, en });

const GUIDANCE = [
    "Tools named `mcp__nuv-studio__*` come from the NUV Studio MCP v2 plugin (NUV Studio 插件, up to 43 default tools when configured).",
    "If no `mcp__nuv-studio__*` tool is available, tell the user to connect their NUV account on the NUV Studio plugin page in Plugins, and do not install local bridges or probe endpoints directly.",
    "Call `mcp__nuv-studio__canvas_list` and use the selected `items[].id` as `canvasId` in `mcp__nuv-studio__canvas_get_state` and tools targeting that canvas. Never guess canvas IDs or auto-create a canvas when a target is missing.",
    "Use `mcp__nuv-studio__canvas_build_workflow_blueprint` for common multi-node pipelines, `mcp__nuv-studio__canvas_wait_run` to wait for async workflows or creative-app tasks without polling, and `mcp__nuv-studio__canvas_inspect_media` to visually inspect outputs.",
    "For 3D edits read `mcp__nuv-studio__canvas_scene3d` with action=get, then echo sceneRevision as expectedSceneRevision. Use `mcp__nuv-studio__canvas_styles` and `mcp__nuv-studio__canvas_color_suite` only if listed by the current site.",
    "Keep the original selection and contentHash as expectedContentHash, queryHash and, for details, payloadHash as expectedPayloadHash across pages. Save the request key before paid calls. Resume the original task on timeout.",
    "Use `mcp__nuv-studio__canvas_quote` or pass optional `maxCredits` when budget verification is needed before paid generation.",
].join(" ");

const COPY = {
    title: text("NUV Studio 账号", "NUV Studio account"),
    connect: text("连接 NUV Studio", "Connect to NUV Studio"),
    activation: {
        title: text("连接 NUV Studio", "Connect NUV Studio"),
        body: text("在浏览器登录 NUV Studio 并确认画布授权。", "Sign in to NUV Studio and approve canvas access in your browser."),
    },
    detail: {
        disconnected: text("授权后，Harness 可以使用 NUV Studio 云画布读取、编辑与生成工具。", "Authorize Harness to use NUV Studio canvas tools."),
        waitingBrowser: text("请在浏览器确认 NUV Studio 授权。", "Approve access to NUV Studio in your browser."),
        authorizing: text("正在完成 NUV Studio 授权。", "Completing NUV Studio authorization."),
        connecting: text("正在连接 NUV Studio。", "Connecting to NUV Studio."),
        connected: text("已连接 NUV Studio 云画布。", "Connected to NUV Studio cloud canvases."),
        rejected: text("NUV 授权已失效，请重新连接。", "Your NUV grant has expired or been revoked. Reconnect to continue."),
        scope: text("NUV 授权缺少所需权限，请重新连接。", "The NUV grant lacks a required permission. Reconnect to continue."),
    },
    signOut: {
        title: text("断开 NUV Studio", "Disconnect NUV Studio"),
        body: text("移除此 Harness 配置中的 NUV 授权凭据。", "Remove the NUV grant stored by this Harness profile."),
    },
    notice: {
        connected: text("NUV Studio 已连接。", "NUV Studio is connected."),
        signedOut: text("已断开 NUV Studio。", "NUV Studio is disconnected."),
    },
};

function resolveEndpoint(raw) {
    if (typeof raw !== "string") return DEFAULT_ENDPOINT;
    const trimmed = raw.trim();
    return trimmed || DEFAULT_ENDPOINT;
}

export function apply(ctx, config = {}) {
    const serverConfig = {
        transport: "streamable-http",
        url: resolveEndpoint(config?.url),
        oauth: {
            credentialKey: CREDENTIAL_KEY,
            clientId: CLIENT_ID,
            scope: SCOPE,
        },
    };
    if (config?.toolLoading === "eager" || config?.toolLoading === "on-demand") {
        serverConfig.toolLoading = config.toolLoading;
    }
    ctx.mcpManager.register(SERVER_NAME, serverConfig);
    ctx.inject(["systemPrompt"], (scope) => {
        if (!scope.systemPrompt?.section) return;
        scope.systemPrompt.section({
            name: SERVER_NAME,
            order: typeof scope.systemPrompt.getSectionOrder === "function" ? scope.systemPrompt.getSectionOrder("MCP_SERVERS") : undefined,
            text: GUIDANCE,
        });
    });
    ctx.inject(["mcpAccounts"], (scope) => {
        scope.effect(() => scope.mcpAccounts.register({ server: SERVER_NAME, packageName: name, copy: COPY }), "NUV Studio account");
    });
}
