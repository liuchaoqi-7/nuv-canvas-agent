---
name: open-canvas
description: 通过远程 MCP 选择或明确创建 NUV Canvas，并打开对应网页画布。
---

# Open NUV Canvas

当用户要求打开、进入或使用 NUV Canvas 时，通过远程 `infinite-canvas` MCP 选择云端画布。不要要求用户启动本机服务、填写地址或复制密钥，也不要通过网页按钮代替工具选择。

## 工作流

1. 先调用 `canvas_list`，读取用户有权访问的个人和 Workspace 画布。
2. 用户已经明确画布名称或 ID 时，从列表中解析唯一目标并调用 `canvas_select`；目标不唯一时先让用户选择，不要猜测。
3. 只有用户明确说要新建画布时，才在读取列表后调用 `canvas_create`。没有画布、名称不存在或选择失败时，绝不自动调用 `canvas_create`。
4. 从 `canvas_select` 或 `canvas_create` 结果取得 `selectionToken`，立即把它显式传给 `canvas_get_state`，确认所选画布和访问权限。
5. 用户确实要求打开网页时，使用工具返回的 `webUrl` 作为最终地址，通过当前环境可用的浏览器打开能力直接打开；不要自行拼接地址。用户只要求 Codex 修改画布时，不必强制打开网页。
6. 后续每次 `canvas_get_state` 或 `canvas_apply_ops` 都显式携带同一个 `selectionToken`。用户要求切换画布时重新执行 `canvas_list` 和 `canvas_select`。

## OAuth 与错误

- 工具提示未登录或授权失效时，让 Codex 使用插件的 OAuth 登录流程，然后从 `canvas_list` 重新开始。
- 权限不足、画布删除或 `selectionToken` 失效时，说明真实错误并重新列出可访问画布；不要切换到其他账号、站点或自动新建。
- `selectionToken` 只在工具之间传递，不向用户展示，不保存到文件，也不跨 Codex 对话复用。
