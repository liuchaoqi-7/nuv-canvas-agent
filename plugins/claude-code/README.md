# NUV Studio · Claude Code 插件

通过远程 Streamable HTTP MCP 与浏览器 OAuth（PKCE `S256`）连接 Claude Code（CLI / IDE）与 NUV Studio 云画布，并自带完整画布操作技能。

## 方式一：通过插件市场安装（含完整画布技能）

在 Claude Code 中添加本仓库 marketplace 并安装 `nuv-canvas` 插件，随后输入 `/mcp` 选择 `nuv-studio` 完成浏览器 OAuth 授权。

## 方式二：命令行直连（支持主站、测试站与代理站）

```sh
claude mcp add --transport http --client-id nuv-claude-code-public --callback-port 18423 nuv-studio https://nuvhub.vip/mcp
```

添加后进入 Claude Code 输入 `/mcp`，选中 `nuv-studio` 并按提示完成浏览器授权。测试站或代理站请将名称和地址替换为目标站点的 `/mcp` 地址。

## 当前工具与恢复

以站点 `tools/list` 和 `canvas_doctor` 为准。使用 [MCP v2 画布操作指南](skills/canvas/SKILL.md) 核对分页、风格导入、场景版本、商业校色和任务恢复。
