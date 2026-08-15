---
name: open-canvas
description: 通过远程 MCP 选择或明确创建 NUV Canvas，并打开对应网页画布。
---

# Open NUV Canvas

当用户要求打开、进入或使用 NUV Canvas 时，通过 NUV Studio 插件的远程 `infinite-canvas` MCP 选择云端画布。不要要求用户启动本机服务、填写地址或复制密钥，也不要通过网页按钮代替工具选择。

## 工具选择

- 只使用远程 `infinite-canvas` MCP；工具名可能带 MCP 命名空间前缀，以 `canvas_list`、`canvas_select`、`canvas_create` 等末段逻辑名称识别。
- 不要使用“当前网页画布”或 `infinite-canvas-local` 的本地兼容接口，也不要检查本地插件缓存来代替远程选择。
- 远程工具列表没有 `canvas_list` 时，停止画布操作并检查 `codex plugin list` 与 `codex mcp get infinite-canvas`。若 MCP 显示本机 `command`、`npx` 或 stdio，或 `marketplace upgrade` 提示不是 Git marketplace，依次执行 `codex plugin remove nuv-canvas@nuv-canvas-agent`、`codex mcp remove infinite-canvas`、`codex plugin marketplace remove nuv-canvas-agent`、`codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main`、`codex plugin add nuv-canvas@nuv-canvas-agent`、`codex mcp get infinite-canvas`、`codex mcp login infinite-canvas`。确认 MCP 是指向 `https://nuvhub.vip/mcp` 的 `streamable_http` 后，完全退出桌面应用再打开并新建对话；不要调用 `canvas_get_state`，也不要声称远程 MCP 缺少画布选择能力。

## 工作流

1. 没有本对话的有效 `selectionToken` 时，第一步必须调用远程 `canvas_list`，读取用户有权访问的个人和 Workspace 画布；禁止先调用 `canvas_get_state`。
2. 用户已经明确画布名称或 ID 时，从列表中解析唯一目标并调用 `canvas_select`；目标不唯一时先让用户选择，不要猜测。
3. 只有用户明确说要新建画布时，才在读取列表后调用 `canvas_create`。没有画布、名称不存在或选择失败时，绝不自动调用 `canvas_create`。
4. 从 `canvas_select` 或 `canvas_create` 结果取得 `selectionToken`，立即把它显式传给 `canvas_get_state`，确认所选画布和访问权限。
5. 用户确实要求打开网页时，使用工具返回的 `webUrl` 作为最终地址，通过当前环境可用的浏览器打开能力直接打开；不要自行拼接地址。用户只要求 Codex 修改画布时，不必强制打开网页。
6. 后续每次 `canvas_get_state` 或 `canvas_apply_ops` 都显式携带同一个 `selectionToken`。用户要求切换画布时重新执行 `canvas_list` 和 `canvas_select`。

## OAuth 与错误

- 工具提示未登录或授权失效时，让 Codex 使用插件的 OAuth 登录流程，然后从 `canvas_list` 重新开始。
- 工具返回“当前没有已连接画布”时，从远程 `canvas_list` 和 `canvas_select` 重新开始，不能回退到本地网页连接；若远程列表工具不可用，按“工具选择”中的插件刷新方式停止并说明。
- 权限不足、画布删除或 `selectionToken` 失效时，说明真实错误并重新列出可访问画布；不要切换到其他账号、站点或自动新建。
- `selectionToken` 只在工具之间传递，不向用户展示，不保存到文件，也不跨 Codex 对话复用。
