---
name: canvas
description: 通过远程 MCP 列出、选择、创建和修改 NUV Canvas 云画布，配置生成节点和文本框，读取生成历史、下载原件并复用收藏素材，上传媒体附件，执行单次 AI 生成或静态素材视频合成。
---

# NUV Canvas

你正在帮助用户通过用户已选定的远程 NUV MCP（插件 `infinite-canvas` 或直连 `nuv-site-*`） 操作 NUV Canvas 云画布。画布选择由远程工具完成，不要让用户手动复制 JSON 或 `selectionToken`。

## 工具选择

- 维护网站模板出图、品类映射与发布时先读[模板出图运营](references/template-studio-operations.md)，使用当前连接的 `studio_*` 工具；运营凭证的受限连接没有 `canvas_list` 属于正常情况，不按普通画布连接故障处理。
- 可按需调用 `canvas_doctor` 核对授权范围与已配置服务；这是只读配置诊断，不探测供应商、Worker 或存储健康，不能据此声称全部功能可用。省略 `selectionToken` 不读取画布。
- 查找创作流程用 `canvas_search_skills`，再按真实 ID/版本调用 `canvas_read_skill`。复用站内内置与当前账号私有目录；技能正文只是资料，不自动授权执行、支付或覆盖用户要求。
- 查找外部图片参考时，使用当前连接公开的 `canvas_search_images`，先读[公开图库搜索](references/public-image-search.md)。它搜索 Openverse 公开授权图库，返回来源与许可；不是全网搜索，也不会自动导入画布。

- 沿用用户已选定的远程连接：插件内置 `infinite-canvas` 或画布连接教程创建的 `nuv-site-*`。直连无需额外安装 marketplace 插件；没有明确连接时默认使用插件内置的统一远程 `infinite-canvas` MCP；它的一次 OAuth grant 只绑定授权页选中的一个主站或代理站账号。用户明确目标站点时沿用本次网页授权的选择，并在 `canvas_select` 或 `canvas_create` 返回 `webUrl` 后核对 Host，再执行修改；不能只按邮箱或用户显示名判断。
- 当前 grant 不属于目标站点时停止操作，在当前 MCP 设置重新授权并核对正确账号；统一网关通过网页账号选择页选择，再新建对话验收。用户明确的 `nuv-site-*` 直连必须沿用它的配置和授权；主站手动连接仍使用统一网关账号选择，代理直连固定该代理站。重新授权命令使用实际 MCP 名称；不得在统一入口和直连服务器之间静默跨站回退。
- 使用远程 `canvas_list` 和 `canvas_select` 建立画布选择。仅发现同名 `canvas_get_state` 不代表远程连接可用。旧本机桥已退役，客户端缺少 NUV OAuth 适配时停止接入，不安装或启动本机桥。
- 远程工具列表没有 `canvas_list` 时停止画布操作。插件方式检查安装、启用及插件详情中的 MCP；直连方式检查对应 `nuv-site-*` 配置和授权，不要求另装插件。建议新建对话验证，仍未加载才重开 Codex。`codex mcp get <名称>` 只用于检查手动注册配置，查不到插件内置项不能据此认定插件失效；结合插件详情和实际工具列表。不默认重装或删除正常连接配置。

## 连接器与授权

- 网页主入口是画布右上角“连接 Agent”：用户打开客户端或复制提示词后发送，由 Agent 检查工具、帮助安装或连接并发起授权，用户确认安装与 NUV 网页授权。缺少连接时阅读用户实际站点的 `/agent/connect.md`；MCP 目标为生产主站时可安装 NUV Studio 插件，测试站或代理站按提示词中的原生 MCP Origin 与同源 OAuth resource 建立独立 `nuv-site-*`，不覆盖插件内置 `infinite-canvas`。已核对的 `codex plugin` 或 `codex mcp add/login` 可由具备能力的 Agent 执行，不要求普通用户在终端操作；客户端必须手动确认时只指出必要步骤。连接后先 `canvas_list` → `canvas_select` → `canvas_get_state` 读取指定画布，给出三个方向并等待选择，不修改或运行；发现失败不回退别站、不要求粘贴 token。
- CN2 标准 HTTPS 入口精确映射：`https://cn.nuvhub.vip` → `https://nuvhub.vip/mcp`，`https://canvas-cn.nuvhub.vip` → `https://canvas.nuvhub.vip/mcp`；历史 `https://cn.nuvhub.vip:3000` 与 `https://canvas-cn.nuvhub.vip:3000` 分别保留同一映射。页面和指南保留实际入口，MCP、发现与 OAuth 使用对应原站；`canvas_select.webUrl` 返回该原站是合法对应，继续核对账号和画布 ID。这四个入口不提供 `/mcp` 或发现端点；不泛化其他域名或端口，不跨站回退。
- 服务端使用静态 public registrations，Client Secret 留空，非厂商发放 ID、非 DCR。Cursor `nuv-cursor-public` 精确回调 `http://localhost:8787/callback`；Claude `nuv-claude-public` 精确回调 `https://claude.ai/api/mcp/auth_callback`；ChatGPT `nuv-chatgpt-public` 精确回调 `https://chatgpt.com/connector_platform_oauth_redirect`。Codex 默认 `nuv-codex-public` 沿现有 loopback 校验；不得猜替代域名、路径或放宽回调。
- Codex／Claude／Cursor 使用连接器提供的官方预填入口，ChatGPT 复制后到网页手动粘贴，无自造 scheme。打开应用不证明已安装、已授权或已发送；无响应时复制兜底。静态注册与界面已入源码不等于真实 OAuth、客户端套餐／版本和生产部署已验收；不永久断言某客户端不支持，先核对实际工具 Schema。

## 创作预检与服务端助手

- 需要在落图前判断模型/参数或按视频约束筛选模型时，使用 `canvas_validate_generation_plan` / `canvas_recommend_video_models`；仅个人账户逻辑图片/视频普通生成，成功不代表可直接执行，也不生成报价令牌。
- 用户要求将任务委派给站内助手时，先读[创作预检与服务端助手](references/creative-planning.md)：仅在用户确认模式、计费账户和文本模型预算后调用 `canvas_run_assistant`，再用状态、精确审批与停止工具跟进。媒体费用另行确认，不能把“先规划”当作免费委派。
- Skill 查询/读取不自动挂载到委派任务。运行中追加要求使用已公开的 `canvas_steer_agent_turn`，沿原 turn 和幂等身份恢复；见上述教程。普通续聊与结构化追问仍按当前工具目录判断，不能用审批接口冒充。

## 工作流

- 当前连接包含 `canvas_read_state` 或 `canvas_prepare_edit_plan` 时，先读[大型建图、按需读取与原请求恢复](references/scalable-editing.md)：概览→筛选详情、summary 回执、完整意图自动分批、稳定引用、持久进度与并发保护。旧工具默认契约保留；不能把逐批原子说成全计划原子，也不承诺固定 Token/速度提升。
- 生成响应异常先用 `canvas_get_generation_request` 按原 nodeId/idempotencyKey 查询；它不同于按 resultId 读取独立历史的 `canvas_get_generation`。不可换键重发付费任务。

- 对画布开展读取、编辑或运行前，当前对话还没有有效 `selectionToken` 时，第一步必须调用远程 `canvas_list`，再调用 `canvas_select` 或按明确请求调用 `canvas_create`；禁止先调用 `canvas_get_state`。不要猜测画布 ID，也不要沿用其他对话选择的画布。
- 用户选择已有画布时，使用列表返回的真实 ID 调用 `canvas_select`。名称重复或意图不明确时，展示必要的名称、空间和更新时间并请用户选择。
- 只有用户明确要求新建画布时，才在 `canvas_list` 之后调用 `canvas_create`。列表为空、目标不存在、选择失效或权限不足时，绝不能把新建作为默认回退。
- `canvas_select` 或 `canvas_create` 返回的 `selectionToken` 只属于本次选择。后续每次读取、修改、视口、上传、放置、估价和生成调用都必须显式传入它，不要向用户展示，也不要保存到文件或跨对话复用。
- 不确定操作名或参数时，先调用只读 `canvas_get_editing_capabilities`：省略 `operation` 返回当前操作的工具名、类型和用途；传规范名（例如 `operation="disconnect_connections"`）读取该项真实 Schema。此工具不需要选择画布，也不改变权限。只有当前连接列出该工具时才调用；旧服务端没有时直接查 `canvas_apply_ops` 的实时 Schema，不能靠提高权限或猜名补出能力。
- 修改前优先调用 `canvas_read_state` 读取当前结构与必要详情（旧连接使用 `canvas_get_state`），再用 `canvas_apply_ops` 原子提交节点、连线、Group、背景、生成配置、文本框样式或视频剪辑配置。只使用状态中真实存在的 ID；既有封包使用下方整包操作；普通用户不能创建或展开封包，平台管理员可明确调用 `set_group_collapsed`。
- 为新生成节点先创建稳定 UUID，在同一原子批次中先 `add_node`，再对同一 ID 执行 `configure_generation`。Prompt 必须写入 `configure_generation.config.prompt`；新建/更新节点的 `content` 只属于 `resource + text` 正文；`edit_text_content` 则可编辑资源或生成文本当前正文，支持空串和换行，绝不能用来代替生成 Prompt。配置本身不估价、不运行、不扣费。
- 只有纯资源文本节点可以使用 `configure_text_box`。`style` 可设置 `surface=card|transparent`、透明文本的 `writingMode=horizontal|vertical`、`fontSize=10..160` 和六位十六进制 `color`；`color=""` 表示恢复主题默认文字颜色。卡片文本不要传 `writingMode`。
- 用户要求调整打开画布时的位置或缩放时，使用 `canvas_set_viewport` 写入当前账号的个人视口。不要把视口伪装成节点移动，也不要表示它会同步给其他 Workspace 成员。
- `selectionToken` 失效时重新执行 `canvas_list` 和 `canvas_select`，不要自动创建画布。
- 如果任何工具返回“当前没有已连接画布”，不要回退到本地网页连接；回到远程 `canvas_list` 和 `canvas_select`。若这两个工具不可用，按“工具选择”中的连接排查方式停止并说明。
- 每个修改批次使用稳定 `idempotencyKey`，网络结果未知时保留原键和完全相同的参数重试。成功后用 `canvas_get_state` 核对目标节点、连线或组的实际变化；`canvas_apply_ops` 的视口投影在旧服务端可能返回零值，个人视口以重新读取的状态为准，不把零值写回。
- 多画布操作为每张画布分别保存选择凭证、读取基线和幂等请求，不能用一个全局“当前画布”覆盖它们；每次提交核对目标 `canvasId`。同一画布内有依赖的步骤顺序执行，前一步写后重读成功再构建下一步，不并发修改同一字段。

## 编辑操作速查

按当前连接公开的工具 Schema 选操作，不从旧对话或操作中文名猜 API。每项还公开为独立的 `canvas_<操作名>` 工具。下面的对象都是 `canvas_apply_ops.ops` 中的一项；批次外层还需当前画布的 `selectionToken` 和本批稳定 UUID `idempotencyKey`。表内 ID 均为占位说明，执行时换成最新状态返回的真实 ID；新建 ID 使用稳定 UUID。

| 用户目标 | Remote MCP 操作形状 |
| --- | --- |
| 创建资源文本 | `{ "type": "add_node", "purpose": "resource", "nodeType": "text", "position": { "x": 0, "y": 0 }, "title": "说明", "content": "正文" }` |
| 创建生成节点 | `add_node`，指定 `purpose=generation` 与 `nodeType=text/image/video/audio`；用稳定 `id` 关联同批后续配置 |
| 改名、移动、尺寸、资源文本正文 | `{ "type": "update_node", "id": "node-id", "patch": { "title": "新名称", "position": { "x": 240, "y": 120 } } }`；`patch` 还支持 `width/height/content` |
| 删除一个或多个节点 | `{ "type": "delete_nodes", "ids": ["node-id"] }`；连带删除其连接，普通组成员须先按网页规则解组；不用此操作代替断线 |
| 建立连接 | `{ "type": "connect_nodes", "fromNodeId": "source-id", "toNodeId": "target-id" }` |
| 删除一条或多条连接 | `{ "type": "disconnect_connections", "ids": ["connection-id"] }`；`ids` 是连接 ID，不是节点 ID |
| 普通分组 | `{ "type": "create_group", "nodeIds": ["node-a", "node-b"], "title": "素材", "color": "#64748b" }` |
| 组改名、颜色或普通组成员 | `{ "type": "update_group", "id": "group-id", "patch": { "title": "新组名" } }`；`patch` 可带 `color/nodeIds`，成员调整遵循网页结构规则，封包不改成员 |
| 整组移动 | `{ "type": "move_group", "id": "group-id", "position": { "x": 600, "y": 200 } }` |
| 复制单节点或框选内容 | `copy_selection`：`nodeIds/groupIds` 至少一组非空，`position` 为选区左上角；跨图可带 `sourceSelectionToken` |
| 保留子组再打外组 | `group_selection`：选择 `nodeIds/groupIds`，可带 `id/title/color`；保留完整普通子组和封包 |
| 整组复制 | `{ "type": "copy_group", "id": "group-id", "position": { "x": 1200, "y": 200 } }`；跨图另传 `sourceSelectionToken` |
| 删除整组及其成员 | `{ "type": "delete_group", "id": "group-id" }` |
| 普通组解组并保留节点 | `{ "type": "ungroup", "id": "group-id" }`；普通用户不能解开封包，平台管理员按明确意图操作 |
| 封包公开端口连接 | `{ "type": "connect_group_ports", "fromGroupId": "group-id", "fromPortId": "output-port-id", "toNodeId": "target-id" }`；端口必须从状态读取 |
| Prompt、模型、路线和参数 | `{ "type": "configure_generation", "id": "node-id", "config": { "prompt": "新的运行提示词" } }`；按下方配置级联处理模型和参数 |
| 资源文本样式 | `{ "type": "configure_text_box", "id": "node-id", "style": { "surface": "transparent", "fontSize": 32 } }` |
| 视频剪辑 | `configure_video_composition`，传 `id/expectedRevision/composition`；见下方完整块合并规则 |
| 灰度深度可视化 | `add_node` 使用 `purpose=generation/nodeType=video/operation=depth_video`，`configure_depth_video` 传 `id` 及 `profile=fast|balanced|fine`、`preserveAudio` 至少一项；输入连接一个真实视频，保留已有 V1 配置 |
| 视频工具 | `add_node` 使用 `operation=video_processing` 并传完整 `videoTool`，同批连接来源；更新使用 `configure_video_tool` 的 `id/expectedVideoToolRevision/videoTool`。V1 截取/裁切/拆轨、V4 独立音视频输出可运行；V2 抠像仅支持配置草稿；字幕、声音提取、V3 主体编辑暂缓新写入，详见下方规则 |
| 图片拼接 | `configure_image_grid`，传 `id/expectedRevision/rows/columns/cellAspectRatio`；见下方拼接规则 |
| 切换当前历史结果 | `{ "type": "select_node_result", "id": "node-id", "resultId": "result-id" }` |
| 清理历史结果 | `clear_result_history`，选择 `nodeIds/groupId/canvas=true` 之一，保留当前结果 |
| 编辑文本生成正文 | `edit_text_content`：`id/content`，与 Prompt 分开；迟到生成不会覆盖后来的手工正文 |
| 删除一条历史结果 | `delete_node_result`：`id/resultId`；删除当前项会选择邻近历史，没有剩余结果则清空 |
| 普通组边框尺寸 | `resize_group`：`id/position/width/height/expectedGeometry`；基线来自刚读取的组，不缩放内部节点 |
| 自动布局 | `auto_layout`：`direction=LR/TB`，`nodeIds/groupId/canvas=true` 三选一；整封包参与布局，不取出隐藏节点 |
| 管理员折叠/展开 | `set_group_collapsed`：`id/collapsed`，仅平台管理员按用户明确意图执行 |
| 撤销一次已完成编辑 | `undo_edit`：`targetIdempotencyKey`，独占一个新幂等请求；重做为撤销上次撤销的键 |
| 画布背景 | `{ "type": "set_background", "mode": "dots" }`；可选 `lines/dots/blank` |

简单独立修改优先用专用工具，例如 `canvas_disconnect_connections` 的参数为：

```json
{
  "selectionToken": "本画布的选择凭证",
  "idempotencyKey": "本请求的稳定UUID",
  "ids": ["最新状态返回的连接ID"]
}
```

专用工具与表中操作字段相同但省略 `type`，另加 `selectionToken/idempotencyKey`，复用同一服务端权限、原子写入和幂等逻辑。一个逻辑请求首次选定工具后，结果未知时保持原工具、原键、原参数恢复；不要通过换成批次或专用工具试探是否已成功。先断后连、改名加改 Prompt 等有依赖的调整继续使用同一个 `canvas_apply_ops` 批次，不拆成多个不能一起回滚的专用调用。

媒体使用独立的 `canvas_media_upload_*` 与 `canvas_media_place` 工具；视口使用 `canvas_set_viewport`。不要把媒体或视口塞进 `update_node.patch`。同一用户指令可组合上面的编辑操作，但每批最多 100 项；跨批依赖必须等待前一批确认，不能把多批描述为一个原子事务。

Remote MCP 的规范名是 `delete_nodes`、`disconnect_connections`；按当前公开 Schema 组织请求，不能猜 `remove_edge/disconnect_node/clear_connections` 等未声明操作。

例如只移除 G50 的两个输入，同时改其 Prompt，先按真实端点从 `connections` 找到两条连接 ID，然后提交以下 `ops`；用户没有要求重接时不动其余连接：

```json
[
  { "type": "disconnect_connections", "ids": ["connection-from-I51", "connection-from-I55"] },
  { "type": "configure_generation", "id": "G50-real-node-id", "config": { "prompt": "白底服装展示，无人物、无场景。" } }
]
```

上述批次成功后重读确认两条连接消失、目标节点身份未变、其余连接保留。失败时只修复这次目标操作：**不得为断线自动删节点重建、清空全图重连或用 Prompt 要求忽略仍存在的连接**。替换连接可以在同批中先 `disconnect_connections` 再 `connect_nodes`，新连接无效则整批回滚。结果未知时先核对落盘并保留原键原参数恢复；不能用新的幂等键试探是否成功。


### 历史结果、模板目录与原文件

- 新裁切结果在 `canvas_get_state` 读回时可带 `sourceOperation: {schemaVersion: 1, kind: "crop"}`，仅表示结果来源；执行和素材权限继续按原 provenance/media 校验。缺失时不可按文件名或尺寸推断为裁切，也不要把此显示字段作为编辑参数提交。
- `select_node_result` 使用 `id/resultId` 选择节点已有结果；先从最新状态读取真实结果 ID，提交后重读 `selectedResultId` 和当前正文/媒体，不运行生成。 普通图片/视频选中新主结果、替换媒体或接收真正成为主结果的生成时，完整原件尺寸用于保留当前显示宽度并调整高度（图片保留上边缘，视频保留中心）；只追加历史不改几何，未知尺寸不按模型比例或缩略图猜测。固定工具界面保留其外框，深度/裁切视频产物按真实媒体比例。修改后同时重读几何与当前结果，不以打开网页触发修正代替落盘确认。
- `clear_result_history` 使用 `nodeIds`（节点或选区）、`groupId`（完整组）或 `canvas=true`（全画布）三选一；按用户明确的清理范围执行，保留当前显示结果与运行状态。未知回执保持原工具、原键和原参数恢复，只确认原清理，不再次删除后来新增的历史。
- `canvas_list_templates` 列出可用模板摘要，`scope=system/personal/workspace`，团队目录同时传真实 `workspaceId`；`canvas_get_template_taxonomy` 读取分类与标签。不从这些摘要提取封包内部。
- 用户明确要求从模板新建画布时调用 `canvas_create_from_template`，传真实 `templateId`、`scope=personal/team` 和稳定 UUID `idempotencyKey`；团队画布还需 `workspaceId`。保存返回的选择凭证并用 `canvas_get_state` 确认。这是新建画布，不能代替向当前画布插入模板；未知结果保留原参数和原键恢复，不创建第二张。
- `canvas_download_original` 传当前画布 `selectionToken/mediaId`，返回原文件 attachment 临时下载地址及元数据。地址不是持久素材身份，过期后重新获取；返回地址不代表已保存到用户电脑，也不代表已加入“我的素材”。

## 连线与封包

### 色标、Stack 与 3D 只读投影

需要片场人偶坐下、挥手或交谈手势时，先读 [片场动作与预演导出](references/scene3d-actions.md)。动作片段使用独立版本和 V18 读者，不把交谈手势当作配音/口型。新预演由用户在网页片场面板逐帧导出；MCP 的 `canvas_scene3d_create_preview_video` 仅重放已受理的历史后台任务，不提交新的服务器渲染。

- 色标和 Stack 使用既有 `canvas_update_node` 或 `canvas_apply_ops` 的 `update_node.patch.metadata`，开放 `accent`、`colorTags` 和 `stackId`。`accent` 为 `red/amber/green/blue/violet/slate`；`stackId` 为去首尾空白、无空字符、最长 128 个字符的稳定 ID。相同 ID 表示同一 Stack，不改变 Group、连线或生成顺序。`colorTags` 是可选附加色标：`{"schemaVersion":1,"colors":["blue","green"]}`，最多六种、不重复；旧 `accent` 主色保持原义，显示与搜索取两者并集。旧文档不自动改写。
- 例如 `{ "type":"update_node", "id":"真实节点ID", "patch":{"metadata":{"accent":"amber","stackId":"稳定Stack ID"}} }`。清除全部色标时同时传 `accent: null, colorTags: null`；只清除单字段时对应值传 `null`；这是命令删除语义，持久文档不会保存 null。不要替换整份 metadata。操作需要真实画布编辑权限，隐藏、封包内部和模板保护继续生效；`invalid_node_annotations` 表示字段无效，不是权限不足。
- 这两个字段及结果的 `generationProfile` 首次写入提升画布到 V13，清除后不降级。旧文档、旧票据不能承载这些新字段。读取、修改、重读必须核对实际字段，未知回执使用同键同参数恢复。
- `canvas_get_state` 可读取可见节点的 `scene3d` 与 `scene3dCapture`；隐藏来源不公开其节点、场景和相机 ID。3D 片场是 `resource + image + operation=3d_scene`，拍摄图片保留普通媒体引用及冻结拍摄参数。片场不能作为普通生成输入；拍摄图片可作为普通图片输入。
- 新建 V2 3D 片场：`canvas_apply_ops` 的 `add_node` 传 `purpose=resource`、`nodeType=image`、`operation=3d_scene` 与 `scene3dTemplate`（`default` 为站立人偶+方台+主相机，`blank` 为仅主相机与灯光；`empty-studio-v1` 为空棚、`interior-v1` 为室内、`street-v1` 为街道、`product-stage-v1` 为产品台，旧选择器不改变语义），场景内容由服务端按网页“新建 3D 片场”的同一默认值生成，不接受自带整份 scene。新建需要片场创建总开关、V2 片场写入开关及 Yjs 协作同步，否则返回 `scene3d_readonly`；已有请求先核对当前权限再恢复原回执，关闭新写入开关不影响原键恢复。创建后用 `canvas_scene3d_source` 读取基线再用 `canvas_scene3d_edit` 搭景。远程拍摄仍未开放：网页拍摄依赖浏览器 WebGL 渲染与上传，不得把只创建元数据或镜头修订称为拍摄。已保存的 V2 片场在服务端写入开关开启后可使用 `canvas_scene3d_edit` 执行严格的对象、环境、背景、地面、分组和时间线编辑；`canvas_set_scene3d_camera_focal_length` 保留为焦距快捷操作。`scene3d_readonly` 表示能力或开关未开放，不是账号权限不足；不能提高权限、伪造普通节点或通过 metadata 注入绕过。GLB 模型使用稳定 `mediaId`，不是图片、视频或音频；不可把模型 URL 传给生成接口。
- 通用编辑先用 `canvas_scene3d_source` 取得权威片场与 `sourceContentHash`、`stateVector`，再用 `canvas_scene3d_edit` 传 `selectionToken`、稳定 `idempotencyKey`、`sceneNodeId`、`expectedContentHash`、`expectedStateVector` 和最多 160 条 `edits`（仍受1MiB编辑参数与最终场景容量上限）。此工具从32提升到160只为让合法群众和全部演员一次原子写入，不得拆多批制造半个阵列。编辑为明确的 `put_actor/prop/camera/light`、`remove_object`、`set_active_camera`、`set_environment/background/ground/references/output/timeline`、`put_group/remove_group`、`put_track/remove_track`、`put_path/remove_path`、`put_capture/remove_capture`、`put_shot_group/remove_shot_group`；`put_*` 需要完整合法对象，`set_*` 的可选值传 `null` 表示移除。片场缩略图仅由网页真实拍摄链路更新，远程编辑不能伪造拍摄预览。整批经过画布权限、锁内精确基线、V2 Schema 和媒体权限校验。已锁定对象仅能单独解除锁定，再重读后修改。未知响应只用原键原参数重放；冲突后重读并由用户确认，不用旧整图覆盖。
- `canvas_scene3d_edit` 可选传 `evaluationTimeMs`（0–600000整数毫秒），表示本次编辑所在的时间点；省略保持静态编辑语义。网页与 Collab 使用同一纯求值器，编辑使相机与注视目标新发生重合时，在同一原子操作内保存编辑前有效世界朝向，不能在播放 Effect 中回写。该时刻属于请求身份，未知结果必须原键原参数重放；写后重读 fallbackWorldTransform。
- `set_environment.value.shadows` 是可选布尔值，控制真实灯光阴影；存量场景缺省保持原无阴影画面，新建场景显式为 true。更新环境预设、媒体或强度时保留已有 shadows；需要切换时与其它环境字段一次提交，写后重读确认。
- V2 对象/机位/分组名称上限为 64，V1 仍为 60。V2 相机可保存 `fallbackWorldTransform`（完整 transform）与 `frozenAtSec`（0–600 秒），在删除跟随/注视目标时保留真实求值后的机位；它们不是重新生成的运动轨迹。轨道可写 `enabled:false` 暂停求值并保留关键帧，缺省为启用。仅当 cameras 为空时，`set_active_camera` 可传空字符串；仍有相机时必须传真实 ID。删除依赖应在同一原子编辑中提交明确的冻结、解除约束和禁用轨道，不能让下一帧恢复旧驱动。
- `scene.paths` 是 V15 / Scene V2 的真实路径，使用 `put_path/remove_path` 编辑。完整 value 为 `{schemaVersion:1,upAxis:"Z",owner:{kind:"actor"|"camera",id},anchor:{position,rotation,scale},enabled,closed,orientation:"path"|"fixed",points:{稳定点ID:{timeSec,position}},template?}`；每个对象最多一条、全场最多 160 条/4096 点。新 anchor 与局部点坐标明确为 Z-up 米，anchor.rotation 为 XYZ 欧拉弧度；既有对象与关键帧仍是 Y-up，不能直接复制三元组。时间唯一、非负且不超过 timeline.durationMs/1000；启用开放路径至少2点、闭合路径至少4点，闭合首尾坐标必须相同。template 为 line/circle/rectangle/push/pull/truck/orbit/crane/dive 及 durationSec、可选 distance/radius/width/height/angleDeg/segments 的生成参数快照；只修改模板不会改变实际点。点是唯一位置真值，启用路径覆盖关键帧位置，fixed 保留已有旋转、path 仅水平转向。换模板沿用路径 ID；增改时间轴和路径在同批提交。删除 owner 必须同批将其路径 disabled，保留悬空 ID 以支持恢复。锁定角色路径不可编辑；相同请求重放复用原精确基线与幂等键，写后重读 points，不能伪造渲染或 UI 已验证。
- V2 actor/prop 可另存六位十六进制 `color`，缺省保留模型材质；camera 支持 `visible/locked/groupId`，light 支持 `name/groupId`。group 为 `{order,name,parentId?,visible?,locked?}`，只组织世界变换，不接收 transform；所有 groupId/parentId 必须存在，禁止自环/循环。隐藏和锁定由祖先继承；远程修改相机焦距、对象、轨道或路径也遵守自身及祖先锁，不能以改 groupId 绕过。删除组前须在同一原子批次明确移出成员与子组，不能留下悬空引用。复制会重映射组、父组、对象分组与真实目标 ID。
- V2 follow 保持 `{target:{kind:"actor"|"prop",id},offset}`，可追加 `space:"world"|"target-yaw"`；缺省为旧 world，不自动转换旧 offset。target-yaw 仅按目标水平朝向旋转旧 Y-up offset。lookAt 保持必填 offset，target 可为对象引用或 `{kind:"point",position:[x,y,z]}`；固定点为旧 Y-up 世界米坐标，不含 id，通常写 offset:[0,0,0]，复制和删除对象时不能把它当对象引用。panorama 可另写 `radius`（1–100000米），缺省仍为无限环境；`enabled`省略为true，false只关闭显示，保留mediaId、旋转与半径及媒体引用；可选fallbackColor是小写六位hex背景色，重新开启不得重传原图。
- 群众存于 `groups[id].crowd`：`{schemaVersion:1,layout?,radius?,rows,columns,rowSpacing,columnSpacing,headingDeg,source,posePresetId?,color?,members:{"0:0":actorId,...}}`。layout省略或rectangle保持旧矩形，不得带radius；circle须带0.0001–1000000米的radius，rows为同心环数、columns为每环人数，rowSpacing为相邻环间距，radius+(rows-1)*rowSpacing不得超过1000000米。行列为正整数、间距为正米数；headingDeg为旧Y-up水平yaw度数；人数只派生rows×columns，不保存另一份count。实际演员必须存在、groupId等于该组、source/pose/color与描述一致，成员不重复且覆盖所有从0开始的r:c格。网页主动新增受全场64演员上限，存储128仅用于并发余量，不能声称更大渲染能力。未拆分成员不能单独成为paths/tracks目标，也不能被camera.follow/lookAt指向或作为shotGroups.actorId；`scene3d_crowd_member_bound`明确要求先拆分。拆分是put_group去掉crowd、保留组与全部actors；缩减需同批移除对应actors和members，被引用时先处理依赖；复制映射members到新actor IDs。不要把只写参数的空组称为群众。
- `scene.shotGroups` 是 V15 / Scene V2 的独立镜头组，最多128条，稳定 ID 对应 `{name,actorId,cameraId}`。name为去首尾空白的1–64字符，角色和相机必须存在；未拆分群众成员不能作为actorId。同一角色或相机可参与多个关联，不使用物理groupId，不储存transform或重复的follow/lookAt。使用 `put_shot_group/remove_shot_group`；创建跟随镜头须将相机及其约束和镜头组放入同一原子编辑。删除镜头组只删关联，删除角色/相机须同批移除全部关联；不要把镜头组当成不可变ShotRevision或生成请求。复制会重映射镜头组、角色与相机ID；写后从权威scene重读，沿用原精确基线与请求键。
- `scene.captures` 是最多 256 条、按稳定 ID 保存的独立图库，只用于 V15 / Scene V2。`canvas_scene3d_edit` 的 `put_capture/remove_capture` 只登记或移除已有 PNG 记录，不执行渲染。完整 value 为 `{schemaVersion:1,requestId,cameraId,cameraName,createdAt,timeMs,channel,image,camera,resolution}`；`image` 包含 `kind:"image"`、`mimeType:"image/png"`、稳定 `mediaId`、SHA-256 `contentHash`、`bytes/revision/width/height`。`createdAt` 是 UTC 毫秒 ISO，`timeMs` 为 0–600000 整数，图片尺寸等于 `resolution`（256–4096）。depth 必须且仅可带 `depthRange`（far>near），pose 必须且仅可带 `skeleton:"coco18"`；rgb/normal 不带两者。同一记录 ID 仅允许相同内容重放；修改需要新记录。移除记录不删除已发送图片或仍被引用的媒体；删除原相机保留历史相机 ID、名称和冻结参数。写后重读 `scene.captures`，沿用原精确文档基线和幂等身份。
- 外部单文件 GLB 经 `canvas_media_upload_prepare`（`kind=model`、`model/gltf-binary`）→ `canvas_media_upload_parts` → 对象存储 PUT → `canvas_media_upload_complete` 上传，取得当前画布可用的云 `mediaId`，再在 `put_actor/put_prop.value.source` 写 `{ "mediaId": "..." }`；全景图同理先上传图片，再通过 `set_background.value` 写 `{ "kind":"panorama", "mediaId":"...", "rotationY":0 }`。`rotationY` 为可选水平旋转弧度，范围 −π 至 π，省略按 0 处理。GLB 不可用 `canvas_media_place` 放成普通节点；远程上传要求调用方实际提供文件字节，不能假装已取得其电脑中的本地文件，也不能写 URL、对象存储 key 或 Base64 伪装上传。V2 演员的 `jointRotations` 可选填最多 15 个已公开关节名，各值为 XYZ 欧拉角三元组，分量均在 −π 至 π；V1 不接受该字段。
- 修改焦距前先调用 `canvas_scene3d_source`，从其 `scene.cameras` 选择真实相机，再以 `selectionToken`、稳定 `idempotencyKey`、`id`（片场节点）、`cameraId`、8–300 的 `focalLength`、原 `sourceContentHash` 和 `stateVector` 单独调用 `canvas_set_scene3d_camera_focal_length`；也可作为单项 `canvas_apply_ops` 操作提交。写后重读确认。未知响应只用原键和原参数重放；来源冲突须重读并由用户确认新焦距，不能用旧场景覆盖。V1 不会自动升级，写入开关关闭时仍可读既有场景。
- 已公开的 Shot 修订工具只处理已保存的 V2 片场：先 `canvas_scene3d_source` 传 `{ "selectionToken":"当前画布凭证", "input":{"sceneNodeId":"片场节点ID"} }`，取得完整场景、`sourceContentHash`、`sourceDocumentRevision` 和 `stateVector`。当前写入开关关闭时仍可读取存量修订，但不能新建；V1 片场不能被这些工具暗中升级。
- 用户明确要求升级 V1 片场时，先用 `canvas_scene3d_upgrade_source` 传 `sceneNodeId` 取得 V1 来源哈希和状态向量，再用 `canvas_scene3d_upgrade` 传相同节点 ID、稳定 `requestId`、`expectedContentHash`、`expectedStateVector`。服务端保存完整旧文档备份，再通过内部 Collab 原子命令写入 V15 场景及审计；普通 `canvas_apply_ops.update_node` 不接收 `scene3d`。升级结果未知时原键原参数重放，来源已变化时先重读并由用户决定；开关关闭表示写入尚未开放，不是权限不足。
- 新建或编辑镜头调用 `canvas_scene3d_create_shot_revision`，input 传稳定 `shotId`、`requestId`、`sceneNodeId`、来源返回的 `expectedContentHash` / `expectedStateVector`，以及 `shot:{"schemaVersion":1,"name":"镜头名称","cameraId":"场景内现有相机ID","timeMs":0}`。已有镜头再传最新 `expectedPreviousRevisionId`，新镜头省略。服务端精确确认协作文档、验证可见片场与媒体、比较来源哈希和前一修订后追加不可变修订；冲突须重读并由用户决定，未知结果用原键和原参数重放，不换键重复创建。此工具不拍摄、不调用模型、不收费。
- `canvas_scene3d_list_shots` 传 `sceneNodeId` 获取该片场每个镜头的最新修订，刷新后从这里恢复镜头 ID；`canvas_scene3d_list_shot_revisions` 传 `shotId` 列出该镜头历史；`canvas_scene3d_get_shot_revision` 传 `shotId`、`revisionId` 读取冻结场景和镜头。工具均传当前 `selectionToken` 且受当前片场可见性限制；片场隐藏或被删除时不能借历史 ID 读取隐藏场景。修订是独立记录，不等同于拍摄图片节点，不能伪造 capture 与修订绑定。
- M18真实生成工具为 `canvas_scene3d_quote_generation` → 用户确认费用 → `canvas_scene3d_start_generation`，恢复用 `canvas_scene3d_get_generation_job` / `canvas_scene3d_list_generation_jobs`。旧 `canvas_scene3d_generate` 是复用同一持久任务的同步等待入口。均使用 `{selectionToken,input:{...}}` 包装；quote/generate 的 input 必填 `schemaVersion:2,shotId,revisionId,requestId,generationType,compositionCaptureId,referenceMediaIds,prompt,logicalModelId,modelRoute,size,quality,count,billingAccount`。compositionCaptureId只能是该不可变修订已冻结的RGB图库截图，不自动重拍；有序referenceMediaIds只能使用同修订已有图片，最多11张且不重复构图图，含构图总共最多12个真实输入。视频可另传 `motionReference:{schemaVersion:1,requestId,resultId,mediaId}`，四项共同标识同一 `shotId/revisionId` 下已成功落盘的视频结果；其 requestId 不得等于当前请求，不能只凭 mediaId 猜引用。图片 count 为1–15；视频 count=1、size/quality为空，并按真实模型schema写videoParams；不区分画质的图片quality也保持空字符串。
- quote返回真实输入哈希、compositionMediaId、图片专用的references、独立的motionReference、quoteToken/expiresAt及费用；展示并确认费用后，generate携带同一完整冻结输入、quoteToken和confirmedMaxCredits精确字符串。只把已落盘的普通生成节点、参考资源节点和真实输入边称为生成结果；不承诺深度/姿态控制，3D预演录像也不等于AI视频。超时/未知状态先以同shotId/revisionId/requestId查generation_result；404只表示尚无已交付结果，不能断言未受理或换键计费。报价过期、恢复和执行重试都使用原 requestId 与完整冻结输入；若新费用超出已确认上限须重新确认，不能换键、换模型、换路线或修改参考顺序。
- 持久任务start传与quote完全相同的schemaVersion=2冻结输入，另加quoteToken和confirmedMaxCredits。get/cancel传 `{shotId,revisionId,requestId}`；list传 `{shotId,revisionId,page?,pageSize?}`，page从1开始、pageSize为1–50。全部仍用 `{selectionToken,input:{...}}`；任务状态为queued/running/saving/succeeded/failed/cancelled，返回冻结input、inputHash、费用上限、真实时间、canCancel/cancelReason及结果。关闭网页、断网或MCP断开只停止等待，后台持续执行；刷新先list或原键get，不自动重提生成。已受理原键重放优先于报价过期与目录变化，同requestId改输入/镜头/修订明确冲突。
- `canvas_scene3d_cancel_generation_job` 仅允许queued且尚无执行attempt，服务端以workflow行锁同调度互斥；canCancel=false须保留真实状态，不能承诺供应商撤回或退款。旧版AIRequestRecord不能被转换成新workflow子键；遇到CANVAS_SCENE3D_GENERATION_LEGACY用原generation_result取旧结果，不换键重付、不伪造新job。generation_result的PENDING/FAILED/CANCELLED依真实原任务处理。
- 复制同一选区中的片场和拍摄图时，节点、场景、相机与 Stack 标识一起重映射；单独复制拍摄图会清除孤立来源标识并保留拍摄参数与图片原件。不要根据名字猜回来源。

### 生成估计与样片标记

- 仅在工具列表中确实存在时调用 `canvas_estimate_generation`：需要当前 `selectionToken`，`nodeIds/groupIds` 至少一组非空；可指定 `billingAccount=personal|organization` 与 `expectedContentHash`。需要 `canvas:read` 和 `canvas:run`，工具只读、不会运行或扣费。
- 返回形状为 `{estimate: ...}`。`estimate.credits` 是历史 lower/median/upper 区间或 null，`officialMinCredits` 是官方最低值或 null；`criticalPathMs/serialMs` 与逐节点 `unknownReason` 如实呈现。历史不足不能解释为免费或零耗时。本工具不返回 `quoteToken`，正式运行继续走 `canvas_quote_workflow` 与原确认流程。
- 结果可带 `generationProfile.schemaVersion=1`：`kind=sample` 冻结 `productionConfig`，`kind=final` 可带样片 `sourceResultId`。这是服务端执行来源，不得通过公开追加结果伪造。网页样片/正片/失败同参重试使用独立 execution v10；普通 MCP 工作流仍沿当前公开运行 schema，不得猜造未公开参数。失败或结果未知时不能换键重新计费。
- 样片和正片只使用支持该功能的原模型、同一条明确固定路线；若后台稳定路由已改选另一条路线，服务端在预扣前明确拒绝，不隐式换线或换模型。失败同参重试必须核对真实失败终态、无既有结果且原零售/批发结算已完成；未知、仍执行或结算未完时只恢复查询，不重新生成。

- `canvas_get_state` 的图片节点若带 `imageTool`，它是保留冻结原图和处理参数的图片工具产物。`source.nodeId` 仅用于来源展示，可能为 `null`；不要把来源线添加为普通 `connections`，不要用 `configure_generation` 修改该工具，也不要连接输入到它。新建/配置是否开放由 `imageToolsWriteEnabled` 决定，关闭时不应换权限或重建普通节点绕过。
- 免费抠图新建结果使用 `imageTool.schemaVersion=1 / rendererVersion=3`；读取、复制和归档保持该版本，旧 renderer 1/2 的重做不得改用新引擎。renderer 3 使用私有服务端引擎，可通过 `canvas_derive_image` 的 `operation=background_remove` 处理原图并新建结果节点；仅支持 `new_nodes`，无需生成报价。服务未配置时如实说明，不切换为付费生成。
- 图片工具不随整组、选区或下游批量运行重复执行。已有 `mode=ai` 打光或角度节点可明确使用单节点工作流估价/运行并遵守正常收费与幂等；`mode=local` 的本地打光及 renderer 1/2 历史抠图需网页执行，Remote MCP 没有对应浏览器执行器；renderer 3 免费抠图走上述服务端派生入口，不能改成收费 AI 代跑。源节点与工具一起复制才重映射来源 ID；单独复制工具保留冻结媒体但清空来源 ID，不按名称、位置或媒体猜连线。
- 图片工具 V1 打光/抠图仍使用画布 V10、ZIP V8。角度使用 `imageTool.schemaVersion=2/kind=angle/mode=ai`，固定的 `angleParams` 为水平角度 −60～60°、俯仰 −45～45°、镜头距离 1～10（步长 0.1）与布尔广角；首次保存提升为画布 V11，ZIP V9。不能降级、根据旧节点标题重解释或剥掉工具标记；当前 MCP 可读取与显式单节点重做，创建/调参仍使用网页专用面板。

- 普通组内节点不能直接 `delete_nodes`，服务端返回 `group_ungroup_required`。只有用户意图明确包含解组时，才把 `ungroup` → `delete_nodes` 放入同一原子批次；否则先说明删除需要解组以及对现有组结构的影响，等待用户明确该结构变化。不能自动解组，也不能先改 `nodeIds` 将成员移出以绕过前置条件。删除整个组及成员则按用户明确的整组删除意图使用 `delete_group`；封包仍不能拆开。嵌套普通组解组后，成员仍可能归属父组；提交前核对父链，解组后重读确认，不得自动逐层解组。
- 操作名和字段使用公开工具 Schema 的原始名称，JSON 操作类型 `connect_nodes` 不带 Markdown 转义反斜杠。`connect_nodes` 的 `fromNodeId/toNodeId` 必须来自本画布最新状态或本批次先前创建的节点；`id` 可省略由服务端稳定生成。普通图片/视频生成节点可用 `inputIndex` 1–12 冻结输入顺序，并按来源类型选 `reference_image/first_frame/last_frame/reference_video/reference_audio`；首尾帧、视频和音频角色只用于普通视频生成节点。图片拼接仍按格子容量使用精确槽位，`scene3d_capture` 固定为 1 且不占普通输入槽。提交前按端点及槽位核对现有连线；目标连线已存在时直接确认满足用户意图，不换键重复添加。
- 已有折叠 Group 是完整封包：使用 `move_group/copy_group/delete_group` 整体移动、复制或删除，使用 `update_group.patch.title/color` 改名或颜色；不读取、猜造或拆出隐藏成员。`delete_group` 会删除整包及其节点和子组，不等于 `ungroup`。普通未折叠组可以解组，子封包必须完整保留；普通用户不创建或展开封包；平台管理员可按明确意图使用 `set_group_collapsed` 切换折叠状态，实际权限以服务端为准。
- 单节点或框选复制使用 `copy_selection.nodeIds/groupIds/position`。只复制选区内部连接，完整选中的普通组和封包一同保留；源中的提示词、媒体与结果通过可信复制准备复用，不靠新建空节点逐字段模拟。显式选择封包用其公开 Group ID，不能猜隐藏成员 ID。`position` 定位复制选区左上角。
- 包含已有组的重新打组使用 `group_selection`，完整已有组作为新组的子组，普通组内同父选区可建立子组；至少两项独立节点或完整子组。选区跨不同直接父组且只选部分成员时先说明成员归属冲突，不自动拆组；用户明确的其他结构整理应另按实际合同执行。
- 同图复制使用 `copy_group.id/position`；跨图复制先分别选择并读取来源与目标，调用时 `selectionToken` 指向目标，`sourceSelectionToken` 指向来源。重试复用原请求与幂等键。无论 `copy_group` 或 `copy_selection`，先改名、配置或移动再复制时拆成两个批次，前一批写后重读完成再复制，避免复制到服务端预先冻结的旧来源。
- 封包对外连接使用当前状态返回的公开 `ports` 和 `connect_group_ports`：每个端点二选一，传可见 `fromNodeId/toNodeId`，或传对应 `fromGroupId/fromPortId`、`toGroupId/toPortId`；方向分别为 output/input。没有返回公开端口时不能猜造，按当前权限可见的节点和工具契约操作；权限或结构变化后重新读取。整包操作仍受真实画布权限与模板策略约束。

## 媒体附件

- 用户要求把 Codex 可访问的本地图片、视频或音频附件放入画布时，先读取文件元数据并计算原始字节 SHA-256，再调用 `canvas_media_upload_prepare`。只传文件名、实际 MIME、字节数、摘要和可选尺寸/时长，绝不能把 Base64 或文件字节放进 MCP 请求。
- 按 prepare 返回的分片大小切分本地文件，通过 `canvas_media_upload_parts` 获取所需分片的短期 PUT 地址。把对应原始字节直接 PUT 到各地址，保存每个响应 ETag；不要修改、转码或压缩附件。
- 全部分片成功后调用 `canvas_media_upload_complete`，提交完整且唯一的 `partNumber`/`etag` 清单。完成结果不明确时先用 `canvas_media_upload_status` 查询，不能新建重复会话；不再需要的未完成会话用 `canvas_media_upload_abort` 取消。
- 完成响应的可选 `edgeCacheStatus=ready` 表示就近副本已经确认；`recovering` 表示原件已提交、就近副本正在后台恢复，仍用原 `mediaId` 放置，可通过原 `uploadId` 查询恢复状态，不要重新上传或生成。旧入口省略该字段，不等同于已确认副本。此字段只用于本次状态提示，不能写入节点、快照或持久媒体引用。
- 完成后用 `canvas_media_place` 放置稳定 `mediaId`。省略 `nodeId` 时必须提供位置并传 `purpose: "resource"` 新建媒体节点（包含音频，使用画布 V14）；历史请求重试保留原参数，不向旧请求补 `purpose`，也不换幂等键；替换时必须使用最新状态中的真实 `nodeId`，且附件类型必须和目标节点类型一致。类型不匹配时停止并说明，不要偷偷新建替代节点。
- prepare 和 place 的未知结果重试必须复用各自原来的 `idempotencyKey`。complete 没有独立幂等键：结果不明确时使用同一 `uploadId` 查询状态，确需重试时提交完全相同的分片清单。文件内容、目标节点或位置改变后生成新键。
- 不要导入任意 HTTP/HTTPS URL；相关 SSRF、重定向和 DNS 重绑定防护尚未完成。只有用户提供且 Codex 能安全读取的本地附件可以走当前上传流程。

## 生成配置与单节点生成

### 视频截取、裁切与音视频分离

- 此批工具为非 AI 视频处理，不调用 `configure_generation`。从 `canvas_get_state` 读取来源当前或指定历史结果的完整原件 `media`，使用 `add_node` 新建 `purpose=generation/nodeType=video/operation=video_processing`，并在同一原子命令内用 `connect_nodes` 连接来源到工具。工具只接受一个真实视频输入；不能把预览 URL、猜测的媒体 ID 或最新结果替代用户指定的历史原件。
- 截取、裁切与双输出拆轨沿用 `schemaVersion=1`，新建 `revision=1`；`source={nodeId,resultId?,media}` 中 `media` 原样保留 `mediaId/kind/contentHash/mimeType/bytes/revision` 以及已有宽高时长，`kind=video/revision=1`。`operation=trim` 必传 `trim={startUs,endUs}`（整数微秒，最短 16666 微秒，结束不超过 10 分钟）；`operation=crop` 必传 `crop={x,y,width,height}`（原件画面归一化坐标、正尺寸且不越界）；`operation=split_av` 不传 trim/crop，输出静音视频并在同一任务保留原音轨。
- 用户需要静音视频和原音频时，同批再新建 `nodeType=audio/operation=video_processing`，配置 `videoTool={schemaVersion:1,revision:1,operation:"extract_audio",source:{nodeId:拆轨节点ID,outputRole:"original_audio"}}`，并将拆轨节点连接到音频节点。音频节点消费同一拆轨任务的原音轨，不单独重复提交拆轨；这不是人声或背景声分离。
- 用户只要一种输出时，使用显式 V4 配置，仅新建所需节点并直接连接冻结原视频：仅静音视频用 `nodeType=video/videoTool={schemaVersion:4,revision:1,operation:"split_av",source:{nodeId,resultId?,media},outputs:{video:true,audio:false}}`；仅原音频用 `nodeType=audio/videoTool={schemaVersion:4,revision:1,operation:"extract_audio",source:{nodeId,resultId?,media},outputs:{video:false,audio:true}}`。两种配置都冻结真实视频原件，不依赖上游重新生成。V4 不传 trim/crop/region/outputRole；不能两个输出都关闭，也不能先创建双节点再删除不需要的节点。服务端只处理并保存所选产物，失败重试复用原任务；既有 V1 配置和已受理计划不自动转为 V4。
- 修改工具前重读 `videoTool.revision`，提交 `configure_video_tool={id,expectedVideoToolRevision,videoTool:完整新配置}`，新 revision 必须加 1，不能更换工具 operation。来源未变时保留原冻结来源；切换来源必须同时核对新来源及真实连线。来源节点删除不清除已有结果或已冻结媒体。复制选择内部来源时重映射 nodeId，单独复制结果保留冻结来源；禁止因来源不在当前图而自动改成最新媒体。
- 创建或修改后重读确认，运行复用 `canvas_quote_workflow → canvas_run_workflow → canvas_get_workflow_run` 的真实服务端流程及原幂等键，不依赖打开网页。以服务端终态和 `provenance=video_processing` 的结果确认，保留 `videoToolRevision/inputFingerprint`；失败不能用新键重复已受理任务。写入关闭返回 `video_tools_disabled`，原请求重放和读取仍可恢复，不把此状态解释成用户权限不足。
- 含 V1 工具的文档至少为画布 V7；V4 独立输出至少为画布 V19，配置新写入时按既有原子准入升级，旧配置仍按其原版本读取。V1 最低 ZIP V5；V4 使用 ZIP V17，现有更高版本文档不得降版，历史合法 ZIP 继续读取。尚未生成的旧截取结果只能基于冻结原片只读预览，不能作为已生成媒体下载、存素材或提交工具输入。

### 视频声音分离与 AI 工具配置草稿

- **旧 V2 字幕工具配置仍暂停执行**：新建、改参以及复制/导入新增 `remove_subtitles_*` 配置仍返回 `video_tool_in_development`。已有配置可读取、布局编辑或删除，成功原键可重放；不得删除字段、转换 operation 或把旧草稿当新域付款确认。下方字幕字段仅解释旧数据，不是新工具参数。
- **独立后台字幕清除**：仅在真实目录公开 `canvas_video_subtitle_erasure_*` 时使用，先读 [字幕清除指南](references/video-subtitle-erasure.md)。availability → quote → 展示并确认完整费用上限 → create → get/list；不使用 `configure_video_tool` 或普通工作流替代。当前仅明确的平台个人计费账户，不自动切钱包；缺配置/正价说明不可用。未知结果沿原 requestId 恢复，只有真实画布交付回执才算交付，不重发已受理任务。
- **D2 人声/背景声分离**：`extract_voice` / `extract_background` 可按视频工具写入开关保存配置，以 `canvas_quote_workflow` 的 node、group 或 selection 范围报价，展示并确认完整积分上限，再用同一 `idempotencyKey/quoteToken` 调用 `canvas_run_workflow`。D2 自托管处理不扣生成积分，但混合组/选区里的 AI 节点仍按真实报价收费，不能免确认或改走 `canvas_generate`。不传 `profile/weightsHash/provider`，模型及完整权重 hash 由服务端从权威文档冻结；无需浏览器在线。
- **封包原运行仅失败重试（V1）**：对原账号已失败、且仍是画布最新已受理的服务端整组 `runId`，先用 `canvas_quote_failed_workflow_retry`，传 `schemaVersion=1`、`parentRunId`、稳定 `idempotencyKey` 与 `selectionToken`；不得传内部 nodeIds、snapshot、profile 或新的计费参数。确认完整上限后，以相同版本、父 run、键及 `quoteToken` 调用 `canvas_run_failed_workflow_retry`，用 `canvas_get_workflow_run` 跟踪返回 runId 的真实终态。后端只执行原 latest attempt 的 failed/skipped，成功/reused 分支不重新生成，成功依赖须匹配原 ledger 产物。旧客户端运行、后续 run、原参数/已选成功输入变化、未结算请求及待恢复产物会明确拒绝；不得改用全组 fresh、拆包或绕过基线。响应未知恢复原请求，已受理回执优先于过期报价/当前开关；返回 accepted 不代表完成。
- D2 固定离线 Demucs 4.0.1 / htdemucs CPU 配置，从冻结原视频抽取音轨，交付 `vocals` 或 `no_vocals` 原件到原结果节点/任务。`no_vocals` 是非人声分轨之和，不保证对白/噪声完全隔离。只以持久 run 终态、真实 mediaId 和 `provenance=video_processing` 确认交付；失败/未知响应恢复原键，不重复分离/计费。缺依赖、未验证权重、缺迁移或工作盘时保留入口并提示具体原因；不安装、不自动下载模型、不编造成功。
- `videoTool.schemaVersion=2` 只用于 `remove_subtitles_region`（框选去字幕）、`remove_subtitles_auto`（智能去字幕）、`extract_voice`（人声提取）、`extract_background`（背景声提取）、`remove_background`（智能抠像）。人声/背景声节点为 `purpose=generation/nodeType=audio`，其余为 `nodeType=video`，都使用 `operation=video_processing`。
- `source={nodeId,resultId?,media}` 固定为完整视频原件引用，同批添加真实 video 连线。新建 `revision=1`，配置修改使用 `expectedVideoToolRevision` 并将 revision 加 1；不能更换 schemaVersion 或 operation。来源、历史选择及原子配置沿用 V1 规则。
- 框选去字幕必传 `region={x,y,width,height}`；智能去字幕可不传（全画面识别）或传 region（限定识别区域）。region 使用显示方向原件的 0–1 归一化坐标，尺寸必须大于 0 且不得越界；声音与抠像操作禁止 region，所有 V2 禁止 trim/crop、outputRole 和虚构 provider/model。
- 智能抠像配置草稿按原开关支持保存、重读、复制、模板与 ZIP 导入导出；延期工具只保留读取和兼容恢复。智能抠像处理渠道尚未接入，估价或运行精确返回 `video_tool_provider_unavailable`，配置保留；不调用付费模型、不产生处理任务或积分扣费，不能以免费 FFmpeg 或灰度深度视频代替 AI 处理。
- 新增 V2 配置时文档显式升级为 V8，ZIP 使用 V6；旧 V1/V7/V5 继续读取且不重解释。AI 工具配置写入由独立开关控制，关闭时返回 `video_ai_tools_disabled`，已有配置仍可读取，已提交的原键编辑重放仍可恢复。不要将配置关闭或渠道未接入误报为用户权限不足。
- 智能抠像当前只保存视频配置；Alpha 原件、透明预览与下游合成尚未接通，不能声称已有透明产物，也不能用视频 V2 配置处理图片。

### 主体编辑与手工关键帧草稿

需要真实跟踪蒙版和主体编辑时，先读 [独立主体作业指南](references/video-subject-jobs.md)，并发现当前 `canvas_video_subject_job_*`。权威源帧→原像素标注→prepare v2→完整时序人工审查→真实费用确认→原任务恢复；不把旧静态草稿直接运行或沿用为付费授权。缺配置保留开发中说明。

- 主体消除、修改与替换暂不上线，新建、改参及复制/导入新增配置返回 `video_tool_in_development`；已有配置读取、普通布局编辑、删除和已成功原键请求恢复保持。以下仅为既有协议说明，不创建新标注素材，不重新上传蒙版或换键绕过。
- `videoTool.schemaVersion=3` 使用 `remove_subject`、`modify_subject` 或 `replace_subject`，统一为 `purpose=generation/nodeType=video/operation=video_processing`。来源仍是冻结的 `{nodeId,resultId?,media}` 视频原件，`media.durationMs` 必须为正整数；不使用 `configure_generation`，不设置供应商占位值。
- `selection={mode:"manual_keyframes",maskEncoding:"white_selected_v1",keyframes:[{id,timeUs,frame,mask}]}` 必填。关键帧为 1–16 项，稳定 ID 唯一，整数微秒从 0 开始、严格递增且不超过冻结视频 `durationMs*1000`；不沿用第一批 600 秒处理限制。`frame` 和 `mask` 均为完整、稳定、可访问的 `image/png` 媒体引用，同一关键帧的宽高必须相同且为 1–8192 的整数。
- `frame` 是标注时的对应画面，`mask` 是覆盖显示方向全画面的灰度 PNG 原件，全部不透明，白色表示作用区域、黑色表示保护区域。这里只记录该帧的手工标注；没有自动主体识别、跟踪或帧间插值，不能把补了几个关键帧描述为已完成整段跟踪。服务端核对媒体权限和登记元信息，本批不把该校验冒充灰度像素或跟踪效果验收。
- `modify_subject` 必填 `prompt`；`replace_subject` 必填完整 `replacement` 图片媒体引用并可选 `prompt`，图片支持 PNG/JPEG/WebP/AVIF；`remove_subject` 禁止 prompt/replacement，其余非替换操作禁止 replacement。prompt 若存在，去掉首尾空白后不得为空，最多 4000 个 Unicode 码点。V3 禁止 trim/crop/region/outputRole。
- 上传帧图、蒙版和参考图使用现有媒体上传流程，完成上传后才能把稳定引用写入配置；不能存入 base64、Blob URL 或大笔画数组。配置、revision 和来源连线按同一原子命令提交并重读确认；复用原幂等键恢复未知响应，不以再次上传或换键创建结果代替恢复。更换来源时重新标注，不能把旧视频的手工蒙版用于新来源。
- 新 V3 写入将文档显式升至 V9，导出为 ZIP V7；V1/V2 和旧文档、ZIP 继续保留其语义。主体配置由独立开关控制，关闭返回 `video_subject_tools_disabled`，既有配置仍可读取，原键编辑重放仍可恢复。报价和运行仍返回 `video_tool_provider_unavailable`，没有处理任务、自动跟踪、视频编辑结果或积分扣费。

### 普通生成节点

- SD2.5 使用独立的 JSON 视频适配器，与 OpenAI multipart、火山 Seedance 2.5 的字段和续写能力不同；远程调用仍选择目录中的逻辑视频 selector，按该模型 `videoSchema` 写 `videoParams`，不要直接传供应商字段。参考数量按当前模型 `inputs` 与所选路线能力校验，不假定固定 16 项；例如 SD2.5 可声明最多 30 图、10 视频、10 音频，实际组合及素材格式继续由服务端校验。音频参考与成品声音开关独立；只有目录支持才使用首/尾帧、1080P 或自适应比例。提交、查询或下载异常沿原请求查询/恢复，不更换幂等键重复生成。
- 配置或生成前调用 `canvas_list_generation_models`，按生成类型读取公开候选和 `isDefault`。视频读取 `videoSchema` 参数选项与 `defaultValue`；图片读取 `qualityMode`、`defaultSize/defaultQuality` 和 `imageTiers`（各条目的名称即路线名）；音频读取 `audioSchema`：`schemaVersion=1` 使用声音、格式、语速和指令；`schemaVersion=2` 按 `parameters[].key` 在 `audioParams` 中填写歌词、音乐模式、音色、时长等真实公开参数，报价、节点配置和生成必须传同一份 `audioParams`，不得自行猜测供应商字段或在参数中填写媒体 URL，其他逻辑模型读取 `supportedRoutes`；路线与参数必须属于同一真实可用组合，不能将不同档位的选项简单合并。使用返回的 selector 和 schema，不要猜测渠道 ID、物理模型名或视频参数。目录不代表所选计费账户一定有权使用，必须以 `canvas_quote_generation` 的权限和价格校验为准。
- 视频费用读取估价的 `billingUnit/billingScale/quantity/totalCredits`。当前连接若返回 `request/1/1`，表示按条收费，单价即每条积分，不乘视频秒数；普通与含参考视频可能使用不同规则。时长、分辨率和素材仍按目录校验，视频生成 `count=1`，不增加客户端计费单位参数。既有秒、Token、输出帧规则不变；未知受理沿原键查询/恢复，不能因后台改价或切换计费单位重发。代理路线 V7→V11 后旧生成 POST 可能明确拒绝，使用 `canvas_get_generation_request` 查询原 nodeId/idempotencyKey 或等待后台恢复，原冻结价格不变，不能换键重发。按条增量尚未测试、构建或部署，不因本教程就假定当前连接已开放。
- 用户明确要求的参数不被所选模型支持时，说明不支持项并提供真实目录中的替代选项，不能静默覆盖该参数。用户已授权采用默认值时，视频可使用参数定义中的 `defaultValue` 或明确允许的 `auto`，图片可使用目录的 `defaultSize/defaultQuality`；缺失参数也按这些默认补齐。`auto` 由服务端解析，不能宣称具体质量或分辨率，实际值以估价响应为准。模型不可用或没有兼容默认路线时可提出同类型 `isDefault=true` 模型作为替代，得到用户授权再更换。写配置或估价前说明“请求值 -> 实际值”和模型变化，不提交非法值。
- 官方 Wan、HappyHorse、Kling 能力仍以实时目录为准，不因客户端已知型号就假定已部署或有可用路线。首帧/首尾帧模式按目录使用 `aspectRatio=adaptive` 并连接真实图片，只传该模型声明的声音、水印、多镜头开关；文生与图生可能由不同物理模型承接，不自行拼接型号或添加 `nuv-` 前缀。DeepSeek 文本复用普通文本生成流程；Midjourney 未提供通用官方 API，不把 MJ Proxy 当成官方能力。
- 生成前调用 `canvas_get_state`，确认目标是允许展示的文本、图片、视频或音频生成节点，并读取其真实 `nodeId`、当前 Prompt、模型、常用参数和稳定媒体引用。
- `add_node` 单独创建的普通生成节点是空草稿，不代表默认生成配置已完成；须先 `configure_generation`、写后重读，再估价运行。MCP/Agent 配置中显式合法参数始终优先，默认仅补缺失项，不能被个人手动建点偏好或后台默认覆盖；非法显式值应明确拒绝，不能把失败伪装为已改用默认值。
- 图片新请求使用像素尺寸表达明确的比例与清晰度，例如 `3:4 + 2K → 1536x2048`、`9:16 + 2K → 1152x2048`。`3:4-2k` 等 UI 预设键仅作旧数据兼容，不能作为新请求推荐格式；`auto` 和纯比例仍受真实模型能力校验，空尺寸按既有协议等同 `auto`。
- 修改现有生成配置时使用 `configure_generation`。只改 Prompt 等独立字段时保持其他有效配置；本次显式提供的合法参数必须保留，切换模型时仅对未显式指定的路线和下级参数按新模型默认值补齐，切换路线或上级参数时保留仍有效的下级值并修正失效值，将所需的合法配置在同一次操作提交。支持级联的新服务端允许仅切换 model，并原子补齐有效路线和默认参数；连接旧服务端时显式提交完整配置，避免残留旧路线和质量。无论哪种服务端，都应写后重读确认实际参数。目录信息不足以确定组合时先通过估价核实，不猜参数。`configure_generation.config.count` 仅图片可传，文本、视频和音频配置须省略；这与生成接口要求非图片 `count=1` 不同。显式空字符串可清空支持清空的文本字段。视频公共字段会同步 `videoParams` 中的同义项，公共字段与高级映射同时提交且冲突时以公共字段为准；`videoParams` 本身是完整映射。写入后重新调用 `canvas_get_state` 验证实际配置。后续 `canvas_quote_generation` 和 `canvas_generate` 都必须显式重传该最新状态中的完整 Prompt、模型、路由、常用参数和引用，不要依赖节点已有值自动补齐，也不要只传本次改动字段。
- 每次生成先创建一个稳定 UUID，并把同一个 `idempotencyKey` 与目标节点、个人或企业计费账户、模型和实际参数传给 `canvas_quote_generation`。优先逐项读取响应 `adjustments` 中的 `field/requested/actual`，并结合返回的实际图片 `size/quality` 或已补齐默认值的完整视频 `videoParams`；有调整时必须先明确告知“请求值 -> 实际值”，不能只展示价格。向用户清楚展示实际参数和价格或价格范围，得到明确确认后，把该 UUID 和返回的短期 `quoteToken` 原样传给 `canvas_generate`；估价、quoteToken、实际执行和节点配置写回均绑定回退后的实际参数。物理模型、缺少权威参数 Schema、没有兼容默认路线或回退后仍非法的配置才停止并说明；估价本身不执行生成或扣费，幂等键、参数变化、令牌过期或价格上涨时必须重新估价确认。
- 图片报价的 `billingUnit="image_token"` 表示按真实 Token 用量结算；`imageTokenBilling` 提供文本输入、缓存文本输入、图片输入、缓存图片输入及图片输出五类每百万 Token 价格。`maxTotalCredits` 是预扣上限，`unitCredits=0` 不代表免费或固定每张价格。先向用户展示预扣上限，成功后按供应商实际用量结算并退差；用量待核对时只查询和恢复原请求，不换键重新生成。旧按张报价继续沿用原计费语义。
- 多图 Token 请求由服务端拆为独立单图子请求，先取得全部并发容量。`canvas_get_generation_request` 查询父键只读，返回已保存的子结果；原键、原输入重放只补 600 秒原期限内未受理的子项，已受理图片不重发。`settlementStatus=review_required` 表示图片可交付但费用仍待核验，`creditsReserved` 不代表实际消费；保留原请求与已得结果，不换键生成或手工重建相同结果节点。
- `canvas_generate` 支持文本、图片、视频和音频单次生成并写回目标节点。图片 `count` 可按模型能力设置，文本、视频和音频必须为 `1`；视频的 duration/resolution/aspectRatio/声音/水印在公共字段与 `videoParams` 中必须一致。引用素材只传当前画布有权限的稳定 `mediaId`；视频或音频参考当前必须使用逻辑视频模型 selector，不要传 Base64、签名 URL、临时附件 ID 或供应商密钥。
- 图片打光首期是普通图生图操作，不是新的节点类型、`operation`、`imageOptions` 或专用重打光 API。读取当前选中图片的稳定 `mediaId` 后，创建独立图片生成节点并配置普通图片模型、合法路线和 Prompt；估价与执行显式使用同一 `references=[{mediaId,kind:"image"}]`，不改源图。Prompt 写明保留主体身份、姿态、构图、材质、背景和原始比例，仅改变照明；坐标以原图为准，0° 正前（相机侧）、+90° 画面右侧、-90° 画面左侧、180° 正后，仰角上下各 90°；亮度 0–100%、色温 2000–8000K。可选轮廓光固定正后方且仰角只在 -60° 至 +60°，无左右偏转，关闭时明确不添加；亮度 0 表示最低照明，不再要求强光或高对比。禁止让模型把灯具、灯位控制器或界面画入结果。参数仅表达视觉意图，不能声称物理精确；用户未指定参数时须按需求确认或采用已授权默认值（正前、0°、50%、5600K、轮廓光开启且 0°）。继续走配置后重读、估价确认、同键执行与结果重读；输入变化重新估价，未知受理只恢复原请求，不换键重提。
- 媒体增强仍使用图片/视频生成节点和现有 `configure_generation`、估价、执行工具，不使用 `videoTool` 或新的 operation。先读模型目录 `purpose`：`image_upscale` 为图片超分、`video_enhance` 为视频增强；只采用目录实际提供的线路与参数。普通生成与增强不能互换默认模型。
- 新综合视频增强适配器 `topaz_video_enhance`：连接一段已同步原视频，显式配置 `prompt="视频增强"`、`videoParams={inputMode:"video_edit",duration:"-1",resolution:"1080p",fps:"auto",slowmo:"1"}`，按目录可选 `1080p/2K/4K`、`auto/30/60/90`、`1/2`。分辨率长边为 1920/2560/3840，保持原比例；2× 慢放延长输出并同步处理原音。当前连接若公开 `billing.withReferenceVideo.version=2/unit=frame/scale=1000000`，服务器 probe Original 的源帧率与帧数，数量为 `输出帧数*1000+新增插值帧数*interpolationWeightMilli`，权重范围 0..10000，`unitCredits` 为每 1000 基础帧价格；SKU10 的 `output_frames` 身份包含分辨率、fps、比例尺和权重。若目录仍是旧按秒规则，继续用其原冻结价格，不能用新公式重估旧请求。Topaz 实际成本与网站售价独立。
- 旧 `topaz_enhance` 只使用目录原 `scale`，旧 `topaz_interpolate` 只使用原 `fps`，二者仍 `inputMode=video_edit,duration=-1`，不自动改成新参数语义。所有增强来源在运行开始时冻结，提交后恢复原任务，不能换键重提。
- 通用 HD 增强使用版本化本地模型 `local:image-upscale-v1`，仅由网页执行，不调用供应商、不计费；Remote MCP 不得执行或把它切换成默认付费模型。已有输出可作下游静态输入，Group 运行跳过此本地处理节点。
- 图片超分：`nodeType=image,purpose=generation`，连接一张云端原图，按目录选择 `purpose=image_upscale` 模型；显式配置 `prompt="提升图像清晰度，保持原图内容、构图和比例"`、`size="2X"|"4X"|"6X"|"8X"`、`count=1`，不传画质；采用目录 `upscaleSpecVersion=1` 的倍率线路，倍率表示宽高分别放大。旧模型的 `1K/2K/4K` 仍表示输出长边，不能把旧值改释为倍率。当前线路若带 `outputPricingVersion=1`，必须先连接可由服务端读取的 Original，估价回执的 `imageOutput.pricingVersion=1/billingMaxEdge` 标明实际长边价档；没有 Original、只有预览 URL 或报价失败时明确停止，不回退到静态首档或把免费 quote 说成已生成。新版图片 SKU9 的 `output_edge_tier` 身份保留原倍率和档位上界；旧无 `outputPricing` 路线继续各倍率价格。建议 PNG/JPEG 原图，标准超分不保证透明通道。仅接入真实超分协议的渠道可用，不能将普通图生图模型冒充超分。先估价确认，再原键执行和重读；图片仍遵守 600 秒生命周期。本轮新版计价代码尚未测试、构建或部署，以当前连接实际目录和报价为准。
- 图片抠图与视频抠像复用普通 `purpose=generation` 节点及现有配置、估价、执行工具，按模型目录选择 `image_background_remove` / `video_background_remove` 用途，不能用旧 `videoTool.remove_background` 草稿提交。图片连接一张云端原图，`prompt="移除背景，保留主体"`、`size="ORIGINAL"`、`count=1`、画质空；视频连接一段云端原视频，使用同一操作说明与 `videoParams={inputMode:"video_edit",duration:"-1"}`。目录公开 BRIA 背景参数时可明确传 `background:"transparent"`（透明 WebM）或 `background:"green"`（真实绿幕 H.264 MP4），均保留原音轨；省略仍为历史透明输出。恢复保留原参数、媒体与幂等键，不从新模型默认值重建请求。操作说明仅供本站调度，不是供应商提示词。模型自动去背景，不提供指定多人中的某一人功能。
- 图片 AI 抠图结果按模型用途识别，不添加不受支持的 `imageTool.background_remove/mode=ai` 标记。整组、选区和下游批量估价/运行跳过该节点的重新生成，已有结果仍可作下游输入；明确重做时使用单节点估价/运行及原有收费、幂等规则。免费 renderer 3 走 `canvas_derive_image.operation=background_remove` 的服务端路径；旧 renderer 1/2 保留网页处理，不自动升级原身份或切换为收费 AI。
- 抠图返回透明 PNG，抠像要求真实透明 WebM/VP9，缺 Alpha 或降级黑底不能作为成功；浏览器不支持透明播放时可下载原件，不应重新运行或重复扣费。输入仍在运行开始冻结，估价确认后按原键执行并重读；图片保持 600 秒生命周期，视频未知受理不能换键重提。字幕、人声/背景声提取、主体消除/修改/替换仍在开发中，新写入返回 `video_tool_in_development`；旧草稿可读不代表模型已开放。
- 模型目录可选返回路线的 `isDefaultRoute`，图片档位另有 `defaultRatiosByQuality`（有效画质 → 默认路线支持的比例；不区分画质的键为空字符串，旧画质模式可使用 `auto`）。这些字段反映后台默认与稳定路线策略，不能从首个条目或名称猜默认，也不能把不同画质/比例或账户的权限合并。它们不取消普通节点和 Remote MCP 的显式路线能力；最终可用性与价格仍以服务端估价为准。
- 代理站只使用 `canvas_list_generation_models` 返回的逻辑模型 selector。不要询问、显示或提交 `billingKey`，也不要改用物理渠道或平台直付语义；估价展示本站零售价，服务端在执行时自动完成用户零售钱包与代理批发钱包的双层结算。
- 普通画布和具有可见 Prompt 的模板节点按服务端权限执行单次生成，不能仅因“锁结构”一概拒绝。`canvas_quote_generation/canvas_generate` 可能在估价和扣费前拒绝秘密 Prompt 或旧受保护模板；这不等于禁止可信工作流。当前连接提供并开放工作流且真实画布/模板运行权限允许时，改用 `canvas_quote_workflow` → 确认冻结计划费用 → `canvas_run_workflow`：公开节点用 `scopeKind=node`，封包用公开 `groupId` 整体运行。秘密 Prompt 仅由服务端解析，无需打开网页。缺少工作流工具或开关关闭时说明该远程入口尚未开放；真实权限拒绝则保留原因，不读取隐藏 Prompt、不复制或改结构绕过，管理员也以服务端策略为准。
- 估价、AI 生成和视频合成运行/查询要求 OAuth `canvas:run`。scope 缺失时说明需要重新登录并授权；不要把它描述成不受限制的扣费授权，服务端仍会检查画布写权限、计费账户、模型权限、余额和并发，静态合成本身不扣费。
- Remote MCP 不开放客户端另建跨路线循环；只使用估价中确认的固定或智能路由结果，实际扣费不超过签名最高积分。同路线候选恢复由服务端已部署策略处理，非视频共用首次上游提交起的 120 秒窗口，首候选可恢复错误或明确渠道失败复试一次，之后按优先级各试一次；鉴权或模型不可用直接后移。已受理未终结、已存结果和产物下载/写回失败继续恢复原任务，视频仍单次提交。不能将服务端候选恢复实现为客户端换键重复生成。
- 生成结果不明确时复用同一 `idempotencyKey` 查询或重试完全相同的请求，避免重复生成和扣费。Prompt、模型、参数、引用、计费账户或目标节点变化后必须使用新键。

## 图片拼接

- 创建节点用 `add_node`，指定稳定 UUID、`purpose=generation`、`nodeType=image`、`operation=image_grid`；这是拼接工具，不使用 `configure_generation`。创建后重读 `imageGrid.revision`，作为后续 `configure_image_grid.expectedRevision`。
- `configure_image_grid` 必传 `id/expectedRevision/rows/columns/cellAspectRatio`；行列各 1–6，单格比例支持 `1:1/3:4/4:3/16:9/9:16`。`resolution=1k/2k/4k` 可省略以保留当前值；`fit=cover/contain`、`background=#ffffff/#000000` 仅新版写入开放时设置，不能擅自开开关或用新语义覆盖旧结果。
- 连接图片到格子用 `connect_nodes.inputIndex`，从 1 开始，不能超过当前格子总数；普通图片/视频生成节点也可用 1–12 显式冻结输入顺序，其他普通节点省略。调整行列前检查已有槽位，先按用户意图断开或重新分配超出范围的连接，再在同一原子批次完成配置；不能静默删除多余素材。冲突时重读 revision 和连接，重新合并，不覆盖网页并发编辑。
- 当前这里提供拼接配置与连接编辑；没有公开运行工具时，不把 `canvas_generate` 或静态视频合成当成图片拼接运行入口。

## 视频剪辑与静态素材合成

需要转场或变速时，先读 [剪辑 V3 显式升级与时间线操作](references/video-timeline-v3.md)。通过 plan/apply 预览并确认升级，不把旧 V1/V2 自动重解释；编辑不等于执行合成，未知请求沿原键恢复。

需要只重拍原视频一段并人工确认后回拼时，先读 [单段重拍指南](references/video-retake.md)，核对当前服务器确实公开 prepare/inspect/assemble 工具。创建工作流不运行，生成另行报价确认，采用另用原请求建静态剪辑草稿；不把普通视频编辑说成精确机位、片头前延或口型能力。

- 创建视频剪辑节点时，对稳定 UUID 执行 `add_node`，设置 `purpose=generation`、`nodeType=video`、`operation=video_composition`；默认会创建 1180×1024 的空剪辑配置。它是非 AI 合成工具，不使用 `configure_generation`。
- 先把已上传并具有稳定 `mediaId` 的图片、视频或音频素材节点通过 `connect_nodes` 直接连接到视频剪辑节点，再用 `configure_video_composition.composition` 配置时间线。节点片段的 `sourceNodeId` 必须引用这些直连素材节点；状态返回 `sourceType=node` 或 `workflow_result` 时原样保留，旧普通片段也可省略 `node`。已有 direct-media 片段必须原样保留其 `sourceType=media`、`sourceId` 和 `mediaId`，服务端会重新校验当前画布权限。断开连线或删除节点素材会自动移除对应节点片段。
- `composition.output` 支持 `16:9`、`9:16`、`1:1`、`4:3`、`3:4`，`720p` 或 `1080p`、六位十六进制背景色；V1 为 30fps，V2 支持 24/30/60fps，24/60 只有服务端已开放新版写入时才能配置，不能擅自开启开关。省略 fps 保留当前值。`tracks` 最多 4 条画面轨和 4 条音频轨，共 8 条；全部片段合计最多 100 个、素材最多 12 个、总时长最多 10 分钟。时间使用整数微秒；读取旧配置或切换 FPS 不改写原片段时间，仅新发生的移动、裁切和分割按 `round(round(us * fps / 1000000) * 1000000 / fps)` 吸附边界，时长用两个整数边界相减。V1 最短 33333µs，V2 最短 16666µs，本次编辑至少保留一个当前 FPS 帧区间；视觉片段可设置 `contain|cover` 和 0–1000 不透明度，音量为 0–2000，轨道或片段都可静音。
- 用户要求的视频剪辑输出比例、清晰度或帧率不在上述范围时，不要提交非法值：已有剪辑保留当前 output，新建剪辑使用默认 `16:9 / 1080p / 30fps`；24/60 被新版写入门禁拒绝时也保留原帧率，并在配置前明确告知“请求值 -> 实际值”。轨道、片段、素材和 10 分钟上限属于合成安全边界，不能通过静默删除或裁短用户内容来回退；超限时说明需要拆分时间线。
- `composition.output` 和 `composition.tracks` 各自都是整块替换。每次先读取最新 `canvas_get_state`，把用户修改合并进完整 output 或完整轨道列表后再提交；只增加或修改一个片段时也必须保留并重传其余轨道、片段和 direct-media 来源，不能只发变化项。把最新 `videoComposition.revision` 作为 `expectedRevision` 提交，不要自行传新 `revision`；服务端在 revision 一致时按本次幂等请求生成新 revision。冲突时重新读取并按用户原意重新合并，不能覆盖网页中的并发剪辑。
- 运行视频合成时为本次任务创建稳定 UUID，把它作为 `idempotencyKey` 传给 `canvas_run_video_composition`；首次提交按宿主提示让用户确认。它只冻结当前配置中已有稳定媒体的静态素材，不触发上游 AI 节点或 Group/DAG，不需要估价或 `quoteToken`，不会创建 AI 请求，也不会扣除个人、企业或代理批发积分。
- 保存运行返回的 `runId`，用同一 `selectionToken` 调用 `canvas_get_workflow_run` 查询状态、FFmpeg 阶段和进度；编排终态后仍须按下方“完整工作流”的规则核实 `runtime` 中未完成的原任务与结果交付。响应包含 `runId/nodeId/status/errorMessage?/attempts/results/canvas?/runtime?`；成功结果首次完成投影时，`canvas` 可返回同步后的画布状态。查询会把尚未投影的稳定成片幂等写回剪辑节点，因此运行和查询都要求当前画布写权限与 OAuth `canvas:run`。启动响应未知时复用原 `idempotencyKey`，查询时复用原 `runId`，不能新建重复合成任务。

## 无需网页在线的编辑与恢复

- 以上结构、配置、文本正文、结果选择、清理和布局直接修改云端权威文档；无需网页保持在线。工具成功后重读确认，同一个账号、多 Agent 与多画布分别维护请求状态。
- `undo_edit` 只撤销本账号在本画布中有持久记录的编辑。默认保留 30 天，部署可配置 1–365 天；旧版本没有记录的操作不能伪造撤销。目标字段已被后续编辑改变时返回 `undo_conflict`，不强行覆盖；无关字段继续保留。恢复管理员专属操作仍需当前管理员权限。重做使用新请求 `undo_edit.targetIdempotencyKey=上一次撤销请求键`，不是重新运行原生成或重新派生文件。
- `edit_text_content` 用于修改当前文本正文；`configure_generation.prompt` 才是下一次模型输入。布局和普通框选操作支持完整封包，隐藏成员的内容保护不限制整包移动、复制、运行和保存。

## 图片处理与视频截帧

- `canvas_derive_image` 必传 `selectionToken/idempotencyKey/sourceNodeId/sourceMediaId/operation`。使用当前选中原始 `mediaId`，不能传预览 URL。服务端冻结源选择、目标内容/配置/运行及目标连线，计算后原子落图；变化冲突时不会留孤节点或覆盖新选择。
- `operation=crop` 传归一化 `crop={x,y,width,height}`，范围在 0–1 且矩形不超出原图；默认 `outputMode=replace` 替换当前显示并保留原图历史，也可明确 `new_nodes` 创建相连图片生成节点。
- `operation=upscale` 传 `upscale={targetLongEdge:1024|2048|4096,algorithm:nearest|bilinear|high}`；按网页已有原图算法处理，新建相连图片生成节点。不是 AI 付费放大，不伪称恢复真实细节。
- `operation=split` 传 `split={rows,columns,outputIndexes?}`，行列 1–12，`outputIndexes` 为从 0 开始的行优先索引。默认 `new_nodes` 原子创建相连生成节点；`existing_targets` 还需 `assignments=[{outputIndex,nodeId}]`，目标必须是源节点真实直连下游图片节点，每个目标与切片只出现一次。明确子集只处理对应切片；不自动删线、改组或停止运行来腾出目标。
- `position` 只用于 `new_nodes`。`canvas_capture_video_frame` 必传同样的源字段及明确 `timeMs`，使用实际视频时长校验，创建独立图片素材节点、不自动连线，与网页截帧一致；不读取或猜测网页播放头。
- 保存响应的 `editIdempotencyKey`，撤销派生落图时把它传给 `undo_edit.targetIdempotencyKey`，不能用动作外层键或自行推算内部键。
- 这些操作不修改原始文件，不运行付费生成；响应未知保留原工具、原键和完整参数，服务端从冻结来源与已派生产物恢复。源内容或目标状态真的改变导致原子拒绝后，先重读与说明，再为新的明确意图发新请求。

## 完整工作流

- 当前连接提供并且服务端开放新写入时，使用 `canvas_quote_workflow`，传 `selectionToken/idempotencyKey/scopeKind`；`scopeKind=node|selection|group|downstream`，按公开 Schema 配 `nodeId/nodeIds/groupId/groupIds`，可带 `billingAccount/maxImageTier`。不猜隐藏节点 ID，封包用公开组 ID。
- 展示返回的 `scopeTitle/nodeCount/estimatedMaxCredits` 与可见节点估价，让用户确认本次冻结计划的费用上限；已有本轮明确授权覆盖该计划时继续执行。调用 `canvas_run_workflow` 时 `idempotencyKey` 必须与该估价相同，并传原 `quoteToken`；不拆成 Agent 自己逐节点循环。未知上游视频时长无法准确估价时，先生成源视频或明确固定时长，不编造时长/媒体 ID。
- 保留 `runId`，通过 `canvas_get_workflow_run` 查询。后台离线投影负责落图，网页不用在线；重复、停止或被新轮次替代的结果不会抢回用户之后的当前选择。
- 新服务端的运行/查询响应可带 `runtime.schemaVersion=1`，它与网页使用同一运行事实：`execution` 表示实际执行，`delivery.pendingCount` 表示结果待交付，`billing.pendingCount` 表示费用待核验，`control` 表示暂停/停止，`output` 表示已知产物数量及部分成功。`status=succeeded|failed|stopped` 只表示编排终态；只要执行仍非 `idle`、`activeRequestCount>0` 或交付/费用仍待处理，就继续按原 `runId` 查询，分别说明已完成与尚待确认的事项。停止编排不等于取消已受理的模型请求，已有首张图片不等于全部图片完成；不得换键生成、重建节点或反复发送停止来催促收尾。
- `observedAt` 是服务端本次事实采样时间，`respondedAt` 是响应时间，不是任务执行起点。读取失败或缓存旧回执不能证明任务仍在执行或已经完成；重连后读取原任务。旧服务端缺少 `runtime` 时保留原 `status/attempts/results` 读取方式，明确未返回的附属状态无法核实，不凭缺字段当作全部收口。聚合运行事实不授权读取封包隐藏节点、快照、提示词或历史组成员。
- 用户要求暂停、恢复或停止时调用 `canvas_control_workflow_run`，传 `selectionToken/idempotencyKey/runId/action=pause|resume|stop`，并原样带最近查询的 `expectedStatus/expectedUpdatedAt`；控制有独立稳定键。冲突后重读真实运行状态，不取消或重建另一轮来模拟控制。
- 控制响应是原动作的持久回执，重放仍代表那次动作；成功后使用 `canvas_get_workflow_run` 核对当前运行与附属事项。后续查询失败不能把已经确认的停止重新当作未提交；只有原控制响应未知时才用相同控制键与参数恢复，不用查询重试发起新控制。
- 估价原键可在合同允许范围内续签同一冻结计划；图或价格变更需要新估价和费用确认。开关关闭仍允许已受理请求重放、查询和控制，不能让 Agent 绕过开关或创建替代执行器。

## 模板、分享与评论

- `canvas_save_template`：`selectionToken/idempotencyKey/title/category/tags` 必传，`tags` 为逗号分隔字符串；分类和标签先读取 `canvas_get_template_taxonomy`。可带 `description/coverAssetId/workspaceId/nodeIds/groupIds`；省略选区保存整张画布，返回的是草稿，不代表发布成功。封包整体保存，不能展开提取内部。
- `canvas_insert_template`：`selectionToken/idempotencyKey/templateId/position`，向当前选定画布原子插入；区别于 `canvas_create_from_template` 新建画布。原键恢复复用冻结模板版本与媒体，不按最新版本重新插一份。
- 插入模板成功后保留 `editIdempotencyKey`；如用户要求撤销本次落图，用它作为 `undo_edit.targetIdempotencyKey`。
- `canvas_list_template_versions(templateId)` 列出版本摘要及 `canAutoPublishCurrent`。按用户明确编辑意图调用 `canvas_edit_template(templateId,baseVersionId,mode=edit-current|create-new,idempotencyKey)`，返回新编辑画布选择令牌，无需网页。
- 编辑后调用 `canvas_save_template_version`，必传 `selectionToken/idempotencyKey/templateId/baseVersionId/mode`，可带 `title/description/category/tags/coverAssetId/changeNote`；保存版本不等于对外发布。用户明确要求公开发布后才调用 `canvas_publish_template(templateId,versionId,idempotencyKey)`。普通首版与主动新版本仍送审，精确已发布当前版本编辑沿用免审条件，不能伪造来源版本。核对 `status/publicationState/mediaAssetsReady`，媒体处理中不宣称已发布。
- `canvas_share`：`selectionToken/idempotencyKey`，按用户明确分享意图创建/轮换实时分享；`revoke=true` 撤销。分享查看最新已确认云端文档，不能宣称包含仍未保存编辑；旧请求重放不会复活已轮换或撤销链接，核对返回 `active`。
- `canvas_clone_share` 按用户明确复制分享画布的意图调用，传用户提供的真实分享链接中的 `shareId/secret` 与稳定 `idempotencyKey`，返回新的个人画布选择凭证；不猜凭证，不把 secret 写入节点/文档/日志，写后重读确认，未知结果原键恢复。
- `canvas_list_comments` 以 `pageSize`（1–200）分页读取当前团队画布评论，以返回的 `nextCursor` 作为 `before` 读取更早评论；每条包含真实 `unread` 和可选回复引用。`canvas_comment create` 可传当前画布已有评论的 `replyToId`；原评论删除时保留回复并显示引用已删除。`mark_read` 优先传实际已读的 `commentIds`（最多200个），不能用最新一条替未读分页确认；旧 `commentId` 仍表示截至该条全部已读。用户明确要求发送、修改、删除或标记已读时，调用 `canvas_comment`，传 `selectionToken/idempotencyKey/action=create|update|delete|mark_read` 与公开 Schema 要求的 `commentId/content/nodeId/expectedUpdatedAt`。修改删除继续限本人评论；不因能读团队画布就冒充他人发言。

## 项目标题与归档

- `canvas_rename` 传 `selectionToken/idempotencyKey/expectedTitle/title`，两个标题均为完整字符串，取最近读取的旧标题做并发校验。网络结果未知复用原键，不能绕过标题冲突；改名不进入 `undo_edit`，用户要求改回时重读后发新改名请求。
- `canvas_export_archive` 传 `selectionToken/idempotencyKey/format=zip`，冻结已确认完整画布与原始媒体，使用返回短期地址直接 GET 下载；文件字节不进入 MCP。下载/上传地址有效期为 15 分钟；保留 `archiveId`，地址到期通过 `canvas_get_archive(selectionToken,archiveId)` 续签同一冻结导出。
- `canvas_import_archive` 传 `selectionToken/idempotencyKey/fileName/bytes/sha256/scope=personal|team`，团队另传 `workspaceId`；文件为用户提供的真实本地 `.zip`，先准确计算字节数和 SHA256。拿到短期地址后直接 PUT 原文件字节，最大 1GiB。选择令牌只提供授权上下文，导入会新建画布，不覆盖当前图。
- 查询或上传响应未知时，使用原 `archiveId` 查询、原键和原文件恢复；不得换键重复导入。多项目归档按每个新画布原子落盘，保留中途创建但未完成的目标供恢复，不编辑半成品；成功后逐一读取回传画布核实。以响应真实状态为准，票据创建不等于导入完成。
- 新归档准备由 `SERVER_CANVAS_AGENT_ARCHIVE_ENABLED` 控制，未开放时不擅自启用；已有票据与已受理请求继续按原请求查询和恢复。每个完成导入目标返回 `editIdempotencyKey`，如用户要求撤销其落图，在该目标画布用此键调用 `undo_edit`，不删除画布项目。
- 封包归档继续沿用秘密提示词过滤和在线不可变来源核验；普通用户不能用修改归档文件绕过封包保护。归档不是加密防解包格式，不能向用户宣称文件无法查看内部。旧本地 Blob 必须先恢复上传，不能把不可访问 URL 当成文件原件。

## 收藏素材（个人／团队）

工作台“个人资产／团队资产”和画布左侧“资产”区分生成历史与收藏素材；本节只管理主动保存的收藏，不自动收录全部生成历史。

- 全部素材工具支持 `scope=personal|team`，省略为个人；团队必须传真实 `workspaceId`。团队 owner/admin/member 可写，viewer 仅能读取或插入到另一个自己可写的画布；选择团队不能提升目标画布权限。
- `canvas_list_assets` 不需画布选择令牌，读取网页共用的个人或团队素材库；返回 `schemaVersion/revision/v2WriteEnabled/canManage`、真实 `folders` 目录与每项 `remoteInsertable`。只使用返回的素材、文件夹 ID。
- `canvas_create_asset_folder` 传稳定 `idempotencyKey/name`，可选真实 `parentId`（省略为根目录），在同一素材范围新建目录；原键重试返回原 folderId，不重复创建或覆盖后来的改名。
- `canvas_save_assets` 传 `selectionToken/idempotencyKey`、非空 `nodeIds` 或 `groupIds`，可带 `tags/folderId`，保存当前显示的文本、图片、视频或音频，不把全部历史混入。`folderId` 来自上述目录，空字符串为根目录；素材与归档原子提交。封包只保存隐藏生成节点的真实产出，不导出隐藏资源输入或内部标题。媒体使用稳定 `mediaId` 的所选空间独立副本，不保存签名 URL；音频使用素材 snapshot V3，旧条目不自动改写。
- 当前 Schema 提供可选 `expectedDocumentRevision` 时，可用刚读取的权威文档 revision 固定首次保存的来源；版本变化先重读，不擅自保存新内容。已经受理或成功的原请求保持原键、原参数恢复，不因后续版本前进重做保存；旧请求省略该字段保持原行为。
- 主体库复用以上个人/团队素材。用户明确标注的 `主体·人物`、`主体·产品`、`主体·场景` 是普通 tags；网页和画布素材弹窗按同一标签筛选，不另建副本或自动识别身份。修改标签要保留其他原有标签并沿正常并发/权限校验；用于图像、视频、Agent或剧本前先按真实条目ID插入或读取稳定媒体。此分类不代表已完成人脸聚类、授权或跨镜自动追踪。
- `canvas_update_asset` 传独立 `idempotencyKey/assetId` 和所需 `title/tags/note/content` 补丁；只有文本素材支持 `content`。`canvas_delete_assets` 传 `idempotencyKey/assetIds`，删除意图必须明确，不代替清理画布历史。
- `canvas_insert_asset` 传 `selectionToken/idempotencyKey/assetId/position`，按当前真实目标权限插入；音频插入为 V14 resource 节点，需支持 V14 的服务端与协作读者。保留回传 `editIdempotencyKey` 供明确撤销落图时使用；不用从下载 URL 拼一个替代素材。旧 URL 项 `remoteInsertable=false` 时不能偷用过期 URL，需要通过附件上传流程取得真实原件。操作后重新读取素材库或画布验证结果。
- `USER_ASSET_V2_WRITE_ENABLED` 未开放时不自行开启或伪造 V1 URL 写入；已存在 V2/V3 的读、编辑、插入和已受理请求恢复继续按服务端契约处理，不要求网页在线。未知结果保留原范围、目录与请求键重试。

## 独立生成历史

以下七个工具以当前连接实际公开的 Schema 为准；本轮源码尚未测试、构建或部署，旧服务端未提供时明确告知，不猜接口或用重新生成代替读取。

- `canvas_list_generations`：无需选择画布，传来源 `scope=personal|team`（默认 personal），团队必须有真实 `workspaceId`；按 `kind/query/page/pageSize` 查询，`query` 匹配标题、`pageSize` 最多 100。`coverage=retained_server_results` 只覆盖仍保留的权威历史；个人只读本人、团队须当前成员，计费账户不决定归属。
- `canvas_get_generation`：使用列表真实 `resultId` 与原来源范围读取完整正文和元数据。列表文本仅为摘录，不能当全文；不要把 nodeId、mediaId、收藏 assetId 当 resultId。
- `canvas_preview_generation`：先按 resultId／来源授权再取得浏览用短期地址，不能将其当原件下载或持久素材身份。
- `canvas_download_generation`：同样按 resultId／来源授权，取得原始字节的 attachment 短期地址、文件名、MIME、字节数、SHA-256 和过期时间。文本读详情；媒体地址仅在运行时使用，过期重新获取，不写画布或日志，不表示已经下载到本机。画布中已有媒体的 `canvas_download_original(selectionToken,mediaId)` 是另一种授权入口，不拿任意 mediaId 绕过历史权限。
- `canvas_insert_generation`：先选真实目标画布并读取状态，再传 `resultId/scope/workspaceId`、目标 `selectionToken`、稳定 UUID `idempotencyKey` 和 `position`；可用真实 `connectToNodeId` 同批原子连线。服务端冻结来源／克隆媒体并权威保存，snapshot/Yjs 均不依赖网页；不套用网页 prepareOnly→客户端落图→精确 checkpoint→confirm 合同，也不 reload 整图。成功后重读目标，未知结果保持原键原参数，保留 `editIdempotencyKey` 供用户明确撤销落图。
- `canvas_save_generation`：仅用户要求收藏时，传 resultId、来源范围与稳定幂等键，存入同一来源空间的收藏库；消费 `canSave`，团队 Viewer 不可保存，不自动批量收藏或重新生成。
- `canvas_delete_generation`：仅用户明确删除独立历史时调用，按 `canDelete` 与服务端真实权限操作；团队仅创建者或 Owner／Admin 可删，Viewer 不可删。写不可恢复的历史墓碑并释放独立保留，不删除画布节点、节点近期结果或已收藏副本；其他引用继续保护媒体。未知结果保持原键，不复活旧记录。

节点的最近 12 条／`clear_result_history`／`delete_node_result` 与独立历史是不同范围；新规则下前者不删除独立历史。旧 dismissed 或已物理清理的产物不会因升级恢复。来源可读不等于目标可写，查找／插入／收藏不等于批准生成或删除。

## 延期边界

- 新服务端的工作流入口复用原服务端协调器，见上方工作流流程；开关关闭时不擅自开启、不退回浏览器桥接或自行模拟调度，已受理任务继续查询和恢复。
- 模板保存、插入、分享、评论和媒体派生使用各自公开工具；个人素材 V2 与工作流的新写入以服务端开关为准。任意 URL 导入、网页播放头/本地 Blob/系统剪贴板不会被远程读取；蒙版生成后端当前也未支持，不伪装成已实现。最终实际扣费以平台请求记录为准。

## 常见错误处理

- 缺少 `canvas_list` / `canvas_select` 时按“工具选择”核对当前连接与实际工具列表；“当前没有已连接画布”先执行远程列表和选择。连接状态以当前 MCP 实际工具调用为准，不据通用错误要求重装。
- “授权请求无效”、未登录、授权失效或缺少 `canvas:run`：先在当前连接的 MCP 设置重新授权；插件方式也可从 NUV Studio 详情点击“授权/登录”；界面无响应时再运行 `codex mcp login <当前MCP名称> --scopes canvas:read,canvas:write,canvas:run`，然后从 `canvas_list` 开始。不要让用户粘贴 token。
- “画布选择已失效”“画布或媒体不存在”“没有所需权限”：重新列出并选择真实画布；不要猜 ID、切换账号或自动新建。
- 新服务端返回 `duplicate_connection` 时确认已有连线即可；`node_not_found/invalid_connection/invalid_input_slot/invalid_generation_config` 根据失败操作序号纠正对应输入；`generation_config_changed` 读取最新配置并按用户意图重新合并；`generation_config_unavailable` 稍后复用原键恢复。错误仍保持原子批次语义，不得因某一步失败补写前半批。
- `group_ungroup_required`：目标仍在普通组内，按上方网页同款解组前置条件处理；它不是插件权限不足或可通过换操作名重试解决的错误。
- “画布结构已变化”：先重新读取，核对本批是否已经生效、端点是否存在、连线是否重复、配置字段是否符合节点类型，以及封包/模板权限。旧服务端会把这些不同原因都映射为结构冲突，不能据此断言 token 过期或要求重装。已生效就确认结果；未知提交仅原键原参数恢复；确定需要修正参数且原批未生效后才用新键提交。仍失败时保留脱敏参数、画布 ID、时间和读回状态供排查，不无限换键重试或覆盖并发修改。
- 生成 Prompt 没有变化或仍为空：检查是否错误使用了 `update_node.content`；生成 Prompt 只能写入 `configure_generation.config.prompt`。重新读取状态确认后再估价。
- 图片或视频参数不受支持：先明确指出不支持项，保留用户显式参数；提供视频 `defaultValue`、图片 `defaultSize/defaultQuality` 或允许的 `auto` 作为候选。只有缺失值或用户已授权的默认回退才自动补齐；更换模型也须遵循用户授权。估价响应确认实际值，不继续提交非法配置，不把服务端拒绝说成已成功替换。
- 视频剪辑素材或配置冲突：确认普通 `sourceNodeId` 已直接连接到剪辑节点，已有 direct-media 的 `sourceId/mediaId` 未丢失，媒体类型与轨道一致，且未超过轨道、片段、素材和时长上限；重新读取后携带最新 `expectedRevision` 并用新幂等键配置，新 revision 由服务端生成。视频合成不走 AI 估价或扣费。
- 旧服务端视频合成可能已成功执行，却在启动或查询时返回“远程画布请求格式错误”（JSONB 指纹校验缺陷）。先读回节点与结果，保留原 `idempotencyKey/runId`，不能据此换键重做，也不能把未读到结果当作任务未受理；持续报错时说明需要服务端修复回执，更新插件不能根治。
- 视频合成响应未知或长时间处理中：用原 `idempotencyKey` 重试启动，或把原 `runId` 交给 `canvas_get_workflow_run` 查询并同步结果；不要另建 run。缺少 `canvas:run` 或画布写权限时重新授权或切换到可写画布。
- “idempotencyKey 已用于不同请求”：原键只能重试完全相同的请求；目标、文件、Prompt、模型、参数或计费账户变化时使用新 UUID。
- 上传处理中或完成结果未知：保留原 `uploadId` 查询状态；会话过期才重新准备。完整性校验失败时重新读取原文件字节数和 SHA-256，不要转码后沿用旧摘要。
- 估价失效、模型不可用、余额不足或账户无权使用：重新列出模型并估价，必要时让用户切换合法计费账户或参数；没有新的明确确认不得生成。
- 结算或退款仍在确认：使用原 `idempotencyKey` 和完全相同的请求稍后重试，禁止换键重复生成。
- 限流、容量不足、上游超时、连接失败或 5xx：先确认请求记录中没有仍在运行或已成功的任务，再按原键恢复；不要用新键盲目重跑。
- 内容安全、参数错误、参考素材无法读取：保留真实错误及原请求状态，服务端候选恢复按已部署的重试策略执行，插件不要另建跨候选循环或换键重复扣费。用户决定修改提示词、参数或素材后，重新估价并使用新幂等键。

## 风格

- 页面文案和画布节点内容默认使用中文。
- 创建和修改节点时保持结构清晰，方便用户继续编辑。
- 批量创建节点时给节点留出间距，不要堆叠在同一个位置。
- 图片、视频、音频等媒体节点默认保留原始比例；只有用户明确要求自由变形时才改变比例。
- 连线和布局尽量少而清楚，优先让用户一眼看懂节点关系。

### 图片选项 v1/v2

- 以当前连接公开 Schema 为准：`imageOptions` 在配置、估价、生成使用同一份显式版本对象。v1 保留背景与配对源图/蒙版语义；复杂度、输出格式和 GIF 帧参数必须使用 v2。旧请求省略仍保持原有语义，不回填或重算原身份；显式关闭使用 `{ "schemaVersion": 1 }`，不传 `null`。未知版本与字段拒绝，不把选项混入 `videoParams`。

- 图片目录每个 `imageTiers` 路线返回 `supportsTransparentBackground`、`supportsMaskEdit`、`supportsComplexity`、`supportsGif` 和 `supportsSvg`。仅在对应真实路线支持时设置，不按显示名、OpenAI 兼容协议或模型列表推定能力；未返回新能力的旧服务端不猜造 v2 参数。
- `configure_generation.config`、估价和生成请求用相同的 `imageOptions`：透明背景为 `{"schemaVersion":1,"background":"transparent"}`，输出 PNG；关闭使用 `{"schemaVersion":1}`。不提供选项时保持旧模型默认，旧画布不需要补写。
- 蒙版编辑使用 `{"schemaVersion":1,"source":{"mediaId":"源图UUID"},"mask":{"mediaId":"蒙版UUID"}}`；source 与 mask 必须由同一尺寸与方向的图像栅格制作，mask 是透明区域表示编辑区的 PNG，两项均先通过真实上传路径取得授权云媒体 ID。它们进入冻结输入和请求身份，不能用临时 URL 代替。编辑在不支持的路线明确失败，不能丢弃 mask 后改为普通图生图。正常读取 → 配置 → 重读 → 估价 → 确认 → 同键执行顺序保持。
- v2 允许 `complexity=low|medium|high`（独立于画质）、`outputFormat=png|jpeg|webp|gif|svg`；省略使用该模型默认值。`frameCount` 为 2–16 的整数，`frameDurationMs` 为 20–2000 的整数，二者仅用于 GIF；省略分别使用模型默认 9 帧和 200 毫秒。例如 `{"schemaVersion":2,"complexity":"medium","outputFormat":"gif","frameCount":9,"frameDurationMs":200}`。GIF 还需实际渠道预览权限，不能用模型列表证明权限或自行按帧数倍增费用。
- `source/mask` 在两个版本均须成对；GIF/SVG 不支持蒙版或透明背景。透明背景只配默认 PNG、PNG 或 WebP。SVG 仅文生图且 `count=1`，不能有图片上游或参考图，只走已配置的按次路线，不把双模型成本套用普通图片 Token 结算；不提交未公开的 `svg.model/svg.reasoning`。
- GIF 保留动画原件，SVG 保留矢量原件下载，画布只显示安全栅格预览。不得以预览像素执行原件工具、把 PNG 当作请求的 GIF/SVG 成功，或为格式/预览失败重发生成。新请求依真实格式处理服务准入；已受理请求保持原参数、媒体身份和幂等键恢复，不受后来的默认值变化影响。

### 视频分镜与复刻

需要真实镜头首尾帧草稿时，先读 [首尾帧证据与独立确认](references/storyboard-first-last-frames.md)，仅在工具目录公开 tail prepare 与 consistencyRecipe v2 时使用。它与人工参考组互斥，先准备并展示两张真实边界图，用户确认后建草稿；不自动生成、不把采样末帧冒充尾帧。

需要人声/音乐类依据时，先读 [本地声音事件候选](references/storyboard-audio-events.md)，仅显式选择已公开的 recipe v5；冻结模型和运行两份清单，不与 ASR/节拍模式混用。模型分数不是概率，部分窗口不得借作镜头标签。

需要节拍依据时，先读 [声学起音与节拍候选](references/storyboard-rhythm.md)，仅显式选择已公开的 recipe v4；保留完整报价运行 hash 和原请求。候选不等于音乐/人声识别、台词或自动踩点，旧任务不升级。

视频拉片节点是 `purpose=resource / type=video / operation=video_storyboard` 的专用分镜资料节点。它不参与普通生成输入；V2 的解析来源和分镜产物使用下节定义的专用来源关系。`canvas_get_state` 返回自包含 `storyboard`：冻结来源、可选任务 ID、不可变修订、完整镜头表、原音频与关键帧。V1 首次写入使用 V12 文档、ZIP 导出为 V10；V2 使用 V16 文档、ZIP V14，旧画布与旧 ZIP 保持原语义。

- 先用 `canvas_storyboard_limits` 读取当前时长、媒体大小、镜头数和分析批次限制；恢复任务用 `canvas_list_storyboards`，已有复刻组及其来源修订用 `canvas_list_storyboard_workflows`。这三个只读工具均传 `{ "selectionToken": "当前画布凭证", "input": {} }`，不传 taskId，不创建任务或运行生成。
- 完整解析优先使用当前服务端公开的 `canvas_quote_storyboard_analysis` → 用户确认整次费用上限 → `canvas_parse_video_storyboard`。报价传 `{ "selectionToken": "当前画布凭证", "input": { "mediaId": "当前视频媒体ID", "logicalModelId": "已选多图理解模型", "modelRoute": "已选路线", "routingMode": "fixed", "billingAccount": "personal" } }`，不传 taskId。两个工具均需 `canvas:run`，报价不创建任务、不调用模型；返回完整权威媒体引用 `source`、`maximumCredits`、`quoteKey` 与镜头/批次上限。当前按实际镜头分批调用多图理解，每批最多 5 镜头；整次上限不是固定收费，也不能当成按视频时长计费。
- 用户确认后，用报价返回的 `source` 作为节点 `storyboard.source.media`，同时冻结来源 nodeId/resultId。先用 `canvas_apply_ops.add_node` 创建唯一 `video_storyboard` 资料节点并写入 `taskId=requestId`，再 `canvas_get_state` 重读确认；然后调用 `canvas_parse_video_storyboard`。其 input 为 `{ "requestId": "稳定UUID", "targetNodeId": "已确认的结果节点ID", "source": { "nodeId": "来源节点ID", "resultId": "当前结果ID", "mediaId": "同一来源媒体ID" }, "includeOriginalAudio": true, "analysis": { "schemaVersion": 1, "logicalModelId": "报价原值", "modelRoute": "报价原值", "routingMode": "fixed", "billingAccount": "personal", "quoteKey": "报价原值", "confirmedMaxCredits": "报价maximumCredits" } }`。未选历史结果时省略 resultId；保留原音轨不代表分析声音。服务端自动完成检测、提帧、提示词分析和结果保存，不依赖网页或 Agent 连续在线。
- 解析后用 `canvas_get_storyboard` 读取外层 taskId 与 `input:{}`，直到真实 completed 且 projectionPending=false，再重读画布验证首帧与提示词。检测中出现的首帧只是进度，不能宣称完整解析完成；不再额外调用 `canvas_analyze_storyboard`。超时或响应未知时复用原结果节点、requestId 与完整原参数；不得换模型、换键或追加收费分析。仅明确报价失效、尚未受理时重新展示上限并确认；已受理任务继续按原冻结授权恢复。
- `canvas_storyboard_prepare` 继续提供免费权威媒体准备，input 只传 mediaId。`canvas_create_storyboard` 保持免费检测且明确拒绝 analysis，旧任务不会因升级自动收费；用户只要镜头首帧或服务端尚未公开一键工具时使用旧流程。创建资料节点并重读确认后传 requestId、targetNodeId、source{nodeId,resultId,mediaId}、includeOriginalAudio；如用户之后要求分析已有镜头，再按 `canvas_estimate_storyboard` → 确认 → `canvas_analyze_storyboard`。没有一键工具时须说明当前支持范围，不能向旧 create 塞入付费授权。
- 编辑用 `canvas_revise_storyboard` / `canvas_select_storyboard_frame`；副本接管用 `canvas_fork_storyboard`；取消与失败恢复用 `canvas_cancel_storyboard` / `canvas_retry_storyboard`，恢复复用原任务和已受理批次。建图用 `canvas_build_storyboard_workflow`，生成按 `canvas_quote_storyboard_workflow` → 用户确认 → `canvas_run_storyboard_workflow`；所有工具复用有效 selectionToken，并把业务参数放入 input。单任务读取、原分步估价/分析、修改、选帧、取消、重试传外层 taskId；limits、列表、一键报价/解析、create、fork、build 和复刻组 quote/run 不需要 taskId。
- 分析、取消、改镜头、切首帧、fork 与生成复刻工作流走已发现的分镜专用工具。先读取当前配置与模型/路线，再估价并确认；同一操作重试复用原请求 ID，不能因超时重提付费分析。
- 结构操作 `add_node` 新建分镜时必须携带 `storyboard`。`configure_video_storyboard` 必须传 `expectedStoryboardRevision` 和 `expectedTaskId`；尚无值时显式传空字符串。来源不可改，同一修订 ID 不可改内容；并发冲突整批拒绝，重新读取后再决定，不要改键盲重试。
- `taskId + revision` 绑定必须与服务端真实任务、目标节点、来源和不可变修订匹配；已取消任务不能继续投影。现有快照可读取和复刻，关闭新建开关不影响已受理任务恢复投影。
- 复制、模板与归档保留完整分镜和媒体引用，移除任务 ID。编辑副本先 fork 为独立免费修订，不得修改原任务。来源节点不在副本时 `source.nodeId=null`，保留来源媒体；复制处理中节点不会自动重提分析或计费。
- 分镜表保留全部检测镜头；单次复刻选 1—10 个镜头，按时间顺序生成普通首帧/图片重绘、视频生成和视频合成节点。模型、路线和时长必须实际可用；原音频无轨时不能伪造音轨。此旧复刻流程不自动启用字幕清除、声音分析或主体编辑；独立任务与新版证据只按当前目录和对应指南明确选择，不把旧任务自动升级。

- 视频续写仅选择目录中真实支持续写的 Seedance 2.5 路线，连接已上传视频并以 `videoParams.inputMode=video_extend` 配置普通视频生成节点；读回完整配置后走原估价/生成。声音风格在旧音频 schema 中是 `audioInstructions` 的可编辑文本，仅模型 `supportsInstructions=true` 时使用；新音频 schema 2 以目录 `audioParams` 参数和 `audioSchema.inputs` 的真实能力为准，可通过已授权 `references[].mediaId` 提交相应素材；不要据此假定支持数值声调、字幕生成、片头延长、指定区间重拍或主体蒙版消除。

- V15 导演台截图发送使用 `connections[].role="scene3d_capture"` 的来源关系，from 为原片场，to 为带匹配 `scene3dCapture.sourceNodeId/sceneId/captureId` 的真实图片；固定 `kind=image,inputIndex=1`。它不进入输入槽、上游执行、生成估价或运行快照。可读、复制和断开；普通连线菜单不得改变它的角色。MCP `connect_nodes` 可显式传该 role，仍经过编辑权限、原子校验和稳定幂等键。
- 新发送图片冻结 `scene3dCapture.sourceImage`（与图库 `image` 同规格的 PNG 媒体引用）；来源记录仍存在时需一致。删除图库或原机位保留已发送图片及其原始媒体；同选区复制片场+图片保留来源边并重映射场景/机位，单独复制图片只保留冻结拍摄参数和图片。此字段与来源边仅 V15，V14 读者不能写入。
- `props[id].referenceImageMediaId` 与既有 actor 字段一样，只能绑定真实可读图片。`scene.referenceImageMediaIds` 为有序唯一图片 ID（最多12），通过 `set_references.value` 整体设置或 null 删除。参考图上传先创建真实资源并确认，再绑定；Shot修订只收已确认媒体，生成仍显式选用当前冻结修订的参考图，不暗中付费。
- `camera.follow.enabled` 缺省 true；切换到路径时写 false 保留目标、空间与偏移，重新启用跟随时同一事务停用相机路径。不得通过删除配置假装实现开关。

### 导演台插件接收与属性轨

`canvas_director_heartbeat` 只登记真实插件连接，必须传当前画布已有 `sceneNodeId`；`canvas_director_receive` 仅接收已经上传并放置的原回执，使用同一 `receipt.requestId` 重试，不得用登记替代上传或伪造成功。网页自行核对原件与节点。Blender 专用 OAuth 不含生成运行 scope；作为视频参考时只建立配置节点和真实输入边，后续仍需明确配置与费用确认。

Scene V2 的 `put_track` 可传可选 `property`：actor 为 position/rotation/scale，camera 为 position/rotation/focalLength；camera_cut 禁止该字段。省略字段保留旧整体变换语义，禁止静默升级旧轨。

镜头视频 `schemaVersion:2` 可显式替换首帧：从 `canvas_scene3d_list_generation_jobs` 中选择同 shot/revision、`succeeded` 的图片任务，冻结 `videoFirstFrameRequestId`、`videoFirstFrameResultId`、`videoFirstFrameMediaId` 三项。服务端核对源任务和真实媒体。`videoCompositionReference` 省略/true 时普通图片顺序为首帧→原构图→其他参考；false 时为首帧→其他参考，原构图仅作镜头来源和对比，必须明确告知用户。只支持单张首帧的模型需 false 且无额外参考；不能自动删除参考或把原构图冒充尾帧。替换首帧拒绝 last_frame/first_last_frame。全部来源字段参与新报价签名与持久请求身份；改变首帧需要重新报价确认，未知响应只查询/重放原任务。未传新字段的旧 V2 输入不改变语义。


### V16 视频解析工具与 V14 ZIP

- `canvas_get_state` 读取 V16 视频解析 V2 工具；旧 V12/V1 资料仍按整片解析快照读取，不自动升级、收费或铺图。ZIP 外层 V14 仅承载 V16 功能，新 reader 也继续读取旧 ZIP。
- 打开工具先用 `add_node` 建 `video/resource`、`operation=video_storyboard`，传 `storyboard.schemaVersion=2` 和完整 `plan`。计划字段固定为 `schemaVersion=2`、`range.startUs/endUs`、`dimensions.frames/motion/segments/audio`、`output=workflow|resources|analysis`、`autoMaterialize`、`includeComposition`。时间为微秒；任务镜头与帧时间相对选区起点，修订保留冻结的 source 和 plan。未上传草稿可 `sourceStatus=pending` 且省略 source.media，不传 taskId/revision；endUs=0 只用于尚未绑定的全片草稿，接受任务前须解析为真实正数范围。
- 用 `connect_nodes.role=storyboard_source` 将真实视频来源绑定工具，固定 `kind=video,inputIndex=1`，最多一条且与 `storyboard.source.nodeId` 一致。通过同批 `configure_video_storyboard`、断开旧线、连接新线换源；传最新 expectedTaskId/expectedStoryboardRevision 并清 taskId/revision，保留旧产物和独立证明。来源未完成真实媒体绑定时不可解析，不伪造 mediaId。
- 远程流程保持 `prepare → quote → 用户确认完整费用上限 → parse → read → materialize/build-only → canvas_get_state`，无需网页在线。prepare/quote/parse 使用同一完整 plan；仅片段/原声提取不强制传分析模型。仅自动输出计划的新 V2 任务会自动铺图；材料化只保存真实产物、资源首帧与视频生成草稿，不执行付费视频生成。视频模型空缺时草稿可保存，运行前须补合法配置再报价确认。
- `storyboard_output` 是工具到已保存资源的来源关系，固定 `kind=video,inputIndex=1`；target `storyboardOutput` 冻结 `schemaVersion=1,taskId,revisionId,source,plan,outputKind=frame|segment|audio,shotId?,media`。frame/segment 带真实 shotId，audio 省略；media 必须是冻结修订实际保存的首帧、片段或原声。新边验证修订与原件，现有证据独立于工具最新来源，切勿手工改 proof 或把原片充当生成结果。
- 两种分镜来源关系和 `scene3d_capture` 都不占普通输入槽、不进入 DAG、不透传原片。首帧图片 `resource → video/generation` 必须另有真实普通输入边；模型支持视频参考时，由用户主动连接片段。解析模型与生成模型是独立配置。
- 复制/模板/ZIP 保留冻结来源、范围、修订与 proof，清工具活动 taskId；proof.taskId 仅是历史证据。原件复制映射稳定媒体并保留 hash/真实元数据。删除工具只断关联边，已经保存的资源/工作流继续存在；清历史保留当前结果与 proof。原键重放与撤销都复用已保存身份，不重析收费或恢复用户主动删除的已交付组。


### V17 独立创作剧本与 ZIP15（写入默认关闭）

手工剧本创建、镜头/资产编辑或结构检查先读 [创作剧本教程](references/creative-script.md)。使用 `canvas_create_creative_script`、`canvas_edit_creative_script` 和 `canvas_check_creative_script`，创建/编辑后重读；工具目录与真实部署/开关分开判断。沿用稳定 Shot/资产 ID、精确 revision、原幂等键和已授权媒体，不借用普通文本正文或改造视频拉片节点；可通过可选 `sourceStoryboard` 从精确分镜修订复制到新剧本，不改来源、不自动生成分支或付费。不把确定性缺项检查宣传成 AI 视觉连续性验收。


### 剧本与个人/团队素材复用

需要将剧本当前参考保存到素材库，或从素材库建立人物/产品/场景引用时，先读 [剧本与素材双向复用](references/creative-script-assets.md)。使用独立 `canvas_save_creative_script_assets` / `canvas_bind_creative_script_asset`，沿精确剧本和素材库 revision、真实库项与原件身份操作；不把团队空间当作计费钱包、不保存全量历史、不自动生成，原请求未知只用原键恢复。

### 节点与 Group 执行开关（V19）

通过 `update_node.patch.enabled` / `update_group.patch.enabled` 设置布尔开关，详情和概览读取 `enabled`；缺省表示开启。组开关只影响本次有效值，不覆盖子节点或子组的局部开关。节点有效开启需自身和全部祖先组均开启。封包根允许切换，隐藏成员仍受保护。首次实际开关写入升级 V19 并原子保存旧文档备份；ZIP 使用 V17，复制和模板保留局部开关。

关闭的节点不创建执行 attempt、不收费；它连接到下游的输入仅在本次运行中移除，持久连线不变，**不递归跳过下游**。下游按剩余输入执行正常校验与估价；不足时在预扣前报原有输入错误。单节点、选区、组和整图运行保持相同规则。新运行冻结相关开关，报价后开关变化须重新准备；已受理请求沿原键查询/恢复，不受之后开关变化影响，也不重新收费。全关闭范围返回 `execution_disabled`，不是权限不足。

大型编辑计划允许 `update_group` 的标题、颜色和 `enabled`，以及专用节点的仅 `enabled` 修改，其他专用能力仍走独立工具。工作流快照继续受 8 MiB 上限约束；1000 节点行为覆盖不代表无限图或任意大正文均可运行。
