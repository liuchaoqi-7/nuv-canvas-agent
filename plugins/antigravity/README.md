# NUV Studio · Google Antigravity 插件

通过远程 Streamable HTTP MCP 与浏览器 OAuth（PKCE `S256`）连接 Google Antigravity（App / CLI / IDE）与 NUV Studio 云画布，自带完整画布操作技能。

## 方式一：安装本插件（含完整画布技能）

```sh
agy plugin validate --strict ./plugins/antigravity
agy plugin install ./plugins/antigravity
```

安装后在 Antigravity 打开 **Plugins → Installed → MCP Servers**（Knowledge Work 布局请先在设置中切换为 Software Engineering），找到 `nuv-studio` 点击 **Authenticate** 完成浏览器授权；CLI 用户也可直接输入 `/mcp` 选中 `nuv-studio` 完成认证。

> **权限说明**：服务端会在 OAuth 授权挑战自动声明完整 `canvas:read canvas:write canvas:run`（含读、写及 AI 生成/工作流运行）。若你此前使用旧版本登录导致令牌缺少 `canvas:run`，在 **MCP Servers** 中对 `nuv-studio` 重新点击一次 **Authenticate** 即可获得完整运行权限。

## 方式二：直接添加远程 MCP（支持 CIMD 自动发现）

NUV 服务端已白名单 Antigravity 官方 CIMD（`https://antigravity.google/oauth/client-metadata.json`）与回调地址（`https://antigravity.google/oauth-callback`）：

1. 在 Antigravity App 打开 **Plugins → Installed → MCP Servers → + → + Custom**，填入目标站点地址（主站 `https://nuvhub.vip/mcp`，代理站或测试站填对应 `/mcp`），**OAuth client** 保持 **Automatic**，点击 **Add** 后点击 **Authenticate**。
2. 或在 CLI 执行 `agy mcp add nuv-studio https://nuvhub.vip/mcp` 后通过 `/mcp` 登录。

## 当前工具与恢复

以站点 `tools/list` 和 `canvas_doctor` 为准。使用 [MCP v2 画布操作指南](skills/canvas/SKILL.md) 核对分页、风格导入、场景版本、商业校色和任务恢复。
