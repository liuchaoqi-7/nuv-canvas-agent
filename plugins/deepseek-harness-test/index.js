export const name = "nuv-studio-harness-test";
export const inject = ["mcpManager", "mcpAccounts"];

const endpoint = "https://test.nuvhub.vip/mcp";
const server = "nuv-studio-test";
const text = (zh, en) => ({ "zh-cn": zh, en });

const copy = {
    title: text("NUV Studio 测试站账号", "NUV Studio test account"),
    connect: text("连接 NUV 测试站", "Connect to NUV test"),
    activation: {
        title: text("连接 NUV Studio 测试站", "Connect NUV Studio test"),
        body: text("在浏览器登录 NUV 测试站并确认授权。", "Sign in to the NUV test site and approve access in your browser."),
    },
    detail: {
        disconnected: text("授权后，Harness 可以使用测试站画布工具。", "Authorize Harness to use canvas tools on the test site."),
        waitingBrowser: text("请在浏览器确认 NUV 测试站授权。", "Approve access to the NUV test site in your browser."),
        authorizing: text("正在完成 NUV 授权。", "Completing NUV authorization."),
        connecting: text("正在连接 NUV 测试站。", "Connecting to the NUV test site."),
        connected: text("已连接 NUV 测试站画布。", "Connected to NUV test canvases."),
        rejected: text("NUV 授权已失效，请重新连接。", "Your NUV grant has expired or been revoked. Reconnect to continue."),
        scope: text("NUV 授权缺少所需权限，请重新连接。", "The NUV grant lacks a required permission. Reconnect to continue."),
    },
    signOut: {
        title: text("断开 NUV 测试站", "Disconnect NUV test"),
        body: text("移除此 Harness 配置中的授权凭据。", "Remove the grant stored by this Harness profile."),
    },
    notice: {
        connected: text("NUV 测试站已连接。", "NUV test is connected."),
        signedOut: text("已断开 NUV 测试站。", "NUV test is disconnected."),
    },
};

export function apply(ctx) {
    ctx.mcpManager.register(server, {
        transport: "streamable-http",
        url: endpoint,
        oauth: {
            credentialKey: "mcp-client/nuv-studio-test",
            clientId: "nuv-harness-public",
            scope: "canvas:read canvas:write canvas:run",
        },
    });
    ctx.effect(() => ctx.mcpAccounts.register({ server, packageName: name, copy }), "NUV Studio test account");
}
