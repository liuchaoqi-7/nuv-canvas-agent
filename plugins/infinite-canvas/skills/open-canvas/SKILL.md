---
name: open-canvas
description: 通过远程 MCP 选择或明确创建 NUV Canvas，并打开对应网页画布。
---

# Open NUV Canvas

当用户要求打开、进入或使用 NUV Canvas 时，通过用户已选定的远程 NUV MCP（插件 `infinite-canvas` 或直连 `nuv-site-*`） 选择云端画布。不要要求用户启动本机服务、填写地址或复制密钥，也不要通过网页按钮代替工具选择。

## 工具选择

- 沿用用户已选定的远程连接：插件内置 `infinite-canvas` 或画布连接教程创建的 `nuv-site-*`。直连无需额外安装 marketplace 插件；没有明确连接时默认使用插件内置的统一远程 `infinite-canvas` MCP；一次 OAuth grant 只绑定授权页选中的一个主站或代理站账号。用户明确站点时沿用本次网页授权的选择，并在 `canvas_select` 或 `canvas_create` 返回 `webUrl` 后核对 Host；不能按邮箱猜测。
- 当前 grant 不属于目标站点时停止操作，在当前 MCP 设置重新授权并核对正确账号；统一网关通过网页账号选择页选择，再新建对话验收。用户明确的 `nuv-site-*` 直连必须沿用它的配置和授权；主站手动连接仍使用统一网关账号选择，代理直连固定该代理站。重新授权命令使用实际 MCP 名称；不得在统一入口与直连服务器之间静默跨站回退。
- 不要使用“当前网页画布”或 `infinite-canvas-local` 的本地兼容接口，也不要检查本地插件缓存来代替远程选择。
- 远程工具列表没有 `canvas_list` 时停止画布操作。插件方式检查安装、启用及插件详情中的 MCP；直连方式检查对应 `nuv-site-*` 配置和授权，不要求另装插件。建议新建对话验证，仍未加载才重开 Codex。`codex mcp get <名称>` 只用于检查手动注册配置，查不到插件内置项不能据此认定插件失效；结合插件详情和实际工具列表。只有确认旧同名 `npx/stdio` 配置且用户已改用远程插件时才按 README 清理该项，不默认重装、删配置或回退本机 Agent。

## 工作流

1. 没有本对话的有效 `selectionToken` 时，第一步必须调用远程 `canvas_list`，读取用户有权访问的个人和 Workspace 画布；禁止先调用 `canvas_get_state`。
2. 用户已经明确画布名称或 ID 时，从列表中解析唯一目标并调用 `canvas_select`；目标不唯一时先让用户选择，不要猜测。
3. 只有用户明确说要新建画布时，才在读取列表后调用 `canvas_create`。没有画布、名称不存在或选择失败时，绝不自动调用 `canvas_create`。
4. 从 `canvas_select` 或 `canvas_create` 结果取得 `selectionToken`，立即把它显式传给 `canvas_get_state`，确认所选画布和访问权限。
5. 用户确实要求打开网页时，使用工具返回的 `webUrl` 作为最终地址，通过当前环境可用的浏览器打开能力直接打开；不要自行拼接地址。用户只要求 Codex 修改画布时，不必强制打开网页。
6. 后续每次 `canvas_get_state` 或 `canvas_apply_ops` 都显式携带同一个 `selectionToken`。用户要求切换画布时重新执行 `canvas_list` 和 `canvas_select`。

## OAuth 与错误

- 工具提示未登录、授权失效或账号不属于目标站点时，先在当前连接的 MCP 设置重新授权；插件方式也可从 NUV Studio 详情点击“授权/登录”，统一网关在网页选择正确账号；界面无响应时再使用 `codex mcp login <当前MCP名称> --scopes canvas:read,canvas:write,canvas:run`，新建对话后从 `canvas_list` 重新开始。
- 工具返回“当前没有已连接画布”时，从远程 `canvas_list` 和 `canvas_select` 重新开始，不能回退到本地网页连接；若远程列表工具不可用，按“工具选择”中的连接排查方式停止并说明。
- 权限不足、画布删除或 `selectionToken` 失效时，说明真实错误并重新列出可访问画布；不要切换到其他账号、站点或自动新建。
- `selectionToken` 只在工具之间传递，不向用户展示，不保存到文件，也不跨 Codex 对话复用。
