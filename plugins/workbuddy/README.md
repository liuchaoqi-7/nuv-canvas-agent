# NUV Studio · WorkBuddy 插件（支持直接本地安装，无需上架审核）

WorkBuddy 桌面端原生支持远程 HTTP MCP 的 RFC 7591 动态客户端注册（`POST /oauth/register` + 本地回调 `/mcp/oauth/callback`）和用户级技能目录 `~/.workbuddy/skills/`，**无需提交任何插件市场审核即可直接安装使用**。

## 方式一：直接本地安装（推荐，无需审核）

### 1. 添加 NUV 远程 MCP

在 `~/.workbuddy/mcp.json`（或在 WorkBuddy 桌面端「自定义连接器 / MCP」）的 `mcpServers` 中加入：

```json
{
  "mcpServers": {
    "nuv-studio": {
      "type": "http",
      "url": "https://nuvhub.vip/mcp"
    }
  }
}
```

> 测试站或代理站将 `url` 替换为对应站点的 `https://<host>/mcp`。

打开 WorkBuddy 连接该服务时，客户端会自动调用 NUV 的 `POST /oauth/register` 完成公开客户端注册，并拉起浏览器让你登录 NUV 账号确认授权（PKCE `S256`，无需 Client Secret）。

### 2. 安装画布操作技能（立即生效，无需重启）

将本目录下的两个技能复制到 `~/.workbuddy/skills/`：

```sh
mkdir -p "$HOME/.workbuddy/skills"
cp -R ./plugins/workbuddy/skills/nuv-canvas "$HOME/.workbuddy/skills/nuv-canvas"
cp -R ./plugins/workbuddy/skills/open-canvas "$HOME/.workbuddy/skills/open-canvas"
```

WorkBuddy 实时扫描 `~/.workbuddy/skills/`，复制后在对话中即可直接识别 `nuv-canvas` 与 `open-canvas` 技能。

## 方式二（可选）：打包为 WorkBuddy 开放平台云端连接器

若后续需要在 WorkBuddy 官方市场供其他用户搜索安装，本目录同时保留了 `open.workbuddy.cn/docs/connector` 规范所需的 `connector-meta.json`、`mcp.json` 与 `icon.png`（NUV 服务端已同步放行 `*.workbuddy.cn`、`*.codebuddy.cn`、`*.workbuddy.ai`、`copilot.tencent.com`、`staging-codebuddy.tencent.com` 云端回调域）。

## 当前工具与恢复

以站点 `tools/list` 和 `canvas_doctor` 为准。使用 [MCP v2 画布操作指南](skills/nuv-canvas/SKILL.md) 核对分页、风格导入、场景版本、商业校色和任务恢复。WorkBuddy 单次连接超时较短时，`canvas_wait_run` 可设 `timeoutSeconds=20`，到期后按原任务继续。
