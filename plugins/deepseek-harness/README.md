# NUV Studio · DeepSeek Harness 插件

适配 DeepSeek Harness `0.3.0+`（兼容 `0.2.3-alpha.4` 及以上版本），通过 Harness 原生 `mcpManager` 与 `mcpAccounts` 管理 NUV Studio 远程 MCP 和网页 OAuth 凭据。

## 安装与连接

1. 在 DeepSeek Harness 打开 **插件 → 添加插件**，粘贴以下 Git 安装地址并确认安装：

```text
git+https://github.com/liuchaoqi-7/nuv-canvas-agent.git#main&path:/plugins/deepseek-harness
```

2. 启用 **NUV Studio**，在插件详情点击 **连接 NUV Studio**。
3. 在浏览器登录并选择要授权的 NUV 账号（支持主站与已验证的代理站账号），确认 `canvas:read canvas:write canvas:run` 权限。
4. 回到 Harness 看到已连接后，从目标画布右上角 **连接 Agent → DeepSeek Harness** 复制当前画布提示词发送到新对话。

## 连接测试站或代理站直连

默认地址为 `https://nuvhub.vip/mcp`。如需直连代理站或测试站，在 Harness 的插件配置（`cordis.patch.yml`）中为 `nuv-studio-harness` 指定 `url`，或在实验性 **连接器** 标签页添加自定义 OAuth MCP 服务器（公开 Client ID：`nuv-harness-public`，Scope：`canvas:read canvas:write canvas:run`）。

## 当前工具与恢复

以站点 `tools/list` 和 `canvas_doctor` 为准。使用 [MCP v2 画布操作指南](../infinite-canvas/skills/canvas/SKILL.md) 核对分页、风格导入、场景版本、商业校色和任务恢复。
