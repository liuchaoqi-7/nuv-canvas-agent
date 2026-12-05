---
name: open-canvas
description: 通过远程 MCP 选择或明确创建 NUV Canvas，并打开对应网页画布。
---

# Open NUV Canvas

当用户要求打开、进入或使用 NUV Canvas 时，通过用户已选定的远程 NUV MCP（插件 `infinite-canvas` 或直连 `nuv-site-*`） 选择云端画布。以远程列表与选择工具确认目标，不通过网页按钮代替工具选择。

## 工具选择

- 沿用用户已选定的远程连接：插件内置 `infinite-canvas` 或画布连接教程创建的 `nuv-site-*`。直连无需额外安装 marketplace 插件；没有明确连接时默认使用插件内置的统一远程 `infinite-canvas` MCP；一次 OAuth grant 只绑定授权页选中的一个主站或代理站账号。用户明确站点时沿用本次网页授权的选择，并在 `canvas_select` 或 `canvas_create` 返回 `webUrl` 后核对 Host；不能按邮箱猜测。
- 当前 grant 不属于目标站点时停止操作，在当前 MCP 设置重新授权并核对正确账号；统一网关通过网页账号选择页选择，再新建对话验收。用户明确的 `nuv-site-*` 直连必须沿用它的配置和授权；主站手动连接仍使用统一网关账号选择，代理直连固定该代理站。重新授权命令使用实际 MCP 名称；不得在统一入口与直连服务器之间静默跨站回退。
- CN2 页面 `https://cn.nuvhub.vip`、`https://canvas-cn.nuvhub.vip` 分别使用 `https://nuvhub.vip/mcp`、`https://canvas.nuvhub.vip/mcp`；历史两个 `:3000` Origin 保留各自同一映射。仅这四个精确入口适用，MCP、发现与 OAuth 使用原站，返回原站 `webUrl` 是合法对应；继续核对账号与画布 ID，不连接备用域名的 `/mcp`。
- 不要检查插件缓存来代替远程列表和选择。
- 远程工具列表没有 `canvas_list` 时停止画布操作。插件方式检查安装、启用及插件详情中的 MCP；直连方式检查对应 `nuv-site-*` 配置和授权，不要求另装插件。建议新建对话验证，仍未加载才重开 Codex。`codex mcp get <名称>` 只用于检查手动注册配置，查不到插件内置项不能据此认定插件失效；结合插件详情和实际工具列表。不默认重装或删除正常连接配置。

## 工作流

1. 没有本对话的有效 `selectionToken` 时，第一步必须调用远程 `canvas_list`，读取用户有权访问的个人和 Workspace 画布；禁止先调用 `canvas_get_state`。
2. 用户已经明确画布名称或 ID 时，从列表中解析唯一目标并调用 `canvas_select`；目标不唯一时先让用户选择，不要猜测。
3. 只有用户明确说要新建画布时，才在读取列表后调用 `canvas_create`。没有画布、名称不存在或选择失败时，绝不自动调用 `canvas_create`。用户明确要求从模板新建时，先用 `canvas_list_templates`（`system/personal/workspace`，团队目录传 `workspaceId`）选定真实模板；必要时用 `canvas_get_template_taxonomy` 读取分类，再调用 `canvas_create_from_template`，传 `templateId/scope=personal|team/idempotencyKey`，团队画布另传 `workspaceId`。这是新建画布，不是插入当前画布；未知结果保持原键和全部参数恢复。
4. 从 `canvas_select`、`canvas_create` 或 `canvas_create_from_template` 结果取得 `selectionToken`，立即把它显式传给 `canvas_get_state`，确认所选画布和访问权限。
5. 用户确实要求打开网页时，使用工具返回的 `webUrl` 作为最终地址，通过当前环境可用的浏览器打开能力直接打开；不要自行拼接地址。用户只要求 Codex 修改画布时，不必强制打开网页。
6. 用户接着要求编辑时，若当前连接提供 `canvas_get_editing_capabilities`，先用它发现操作；传可选 `operation` 可查看单项 Schema，无需选择令牌。简单单项可用 `canvas_<操作名>`，多步依赖用原子 `canvas_apply_ops`；单节点/选区复制使用 `copy_selection`，保留子组打外组使用 `group_selection`，已有结果选择/清理使用 `select_node_result/clear_result_history`，原文件下载地址使用 `canvas_download_original`；以当前 Remote MCP 的公开工具 Schema 组织操作，并使用同插件的 `canvas` 技能核对字段。删除节点规范名为 `delete_nodes`，删除一条或多条线为 `disconnect_connections`（传连接 `ids`）；按当前公开规范名调用，不要为断线删除重建节点。普通组成员删除仍需先解组；仅当用户明确要解组时才提交 `ungroup` → `delete_nodes` 原子批次，否则说明所需结构变化，不自动解组。嵌套普通组解组后，成员仍可能归属父组；提交前核对父链，解组后重读确认，不得自动逐层解组。
7. 后续每次 `canvas_get_state` 或 `canvas_apply_ops` 都显式携带同一个 `selectionToken`。用户要求切换画布时重新执行 `canvas_list` 和 `canvas_select`。

## OAuth 与错误

- 工具提示未登录、授权失效或账号不属于目标站点时，先在当前连接的 MCP 设置重新授权；插件方式也可从 NUV Studio 详情点击“授权/登录”，统一网关在网页选择正确账号；界面无响应时再使用 `codex mcp login <当前MCP名称> --scopes canvas:read,canvas:write,canvas:run`，新建对话后从 `canvas_list` 重新开始。
- 工具返回“当前没有已连接画布”时，从远程 `canvas_list` 和 `canvas_select` 重新开始，不能回退到本地网页连接；若远程列表工具不可用，按“工具选择”中的连接排查方式停止并说明。
- 权限不足、画布删除或 `selectionToken` 失效时，说明真实错误并重新列出可访问画布；不要切换到其他账号、站点或自动新建。
- `selectionToken` 只在工具之间传递，不向用户展示，不保存到文件，也不跨 Codex 对话复用。

## 后续操作

选中画布后，云端编辑、模板插入/保存、分享、媒体派生与已开放的工作流执行都不要求网页保持在线。`canvas` 技能包含完整操作契约。真实权限仍由服务端判断：普通用户可整体操作已有封包，创建和展开封包仍限平台管理员。新工作流与素材版本写入须由部署开关开放，不能擅自启用。

`undo_edit` 可按原幂等请求撤销有记录的编辑，默认保留 30 天且不覆盖之后的冲突字段；结果未知时先恢复原请求，不能把撤销或重做当成探测提交是否成功的方法。

用户明确要求改画布项目标题时用 `canvas_rename` 携带最新 `expectedTitle`，不改节点标题。完整 ZIP 导入会新建画布；`canvas_import_archive` 只准备短期上传，直接 PUT 后再按 `archiveId` 查询原结果，不把准备票据当成创建成功。导出/导入详细契约见 `canvas` 技能。

单次生成因秘密 Prompt 或旧模板策略拒绝时，按 `canvas` 技能核对可信工作流入口：权限允许且工具/开关已开放则使用 `canvas_quote_workflow` → 确认费用 → `canvas_run_workflow`，封包使用公开组 ID，无需打开网页。缺工具或开关关闭时说明入口尚未开放，不能通过展开、复制或读隐藏 Prompt 绕过。
