# 大型建图、按需读取与原请求恢复

以当前连接的公开工具 Schema 为准；`remote-canvas-20261024-v2` 是增量契约，旧 `canvas_get_state` 和编辑工具默认全量返回保持兼容。无需打开网页。所有编辑仍须当前账号/空间/画布权限；封包、组内删除和秘密 Prompt 的保护不变。

## 先读必要信息

1. 选定画布后调用 `canvas_read_state`，默认 `view=overview`，每类列表默认 40 项、最大 100 项。概览包含 ID、类型、几何、配置摘要和正文/Prompt 字节数，不把全文塞回模型。
2. 用 `nodeIds` 选节点，或 `groupIds` 选完整可见组子树；可同时使用。`view=details` 读取完整 JSON，`fields` 可筛选节点/组字段，始终保留 ID。连线返回与选定节点相接的公开连线；选择隐藏成员不会扩大权限。
3. 概览续页传 `nextOffset → offset`，保持筛选字段不变，并传上一页 `contentHash → expectedContentHash`、`queryHash`。详情每片最多 32 KiB UTF-8 字节，用 `nextContentOffset → contentOffset`，还必须传 `payloadHash → expectedPayloadHash`。拼接全部 `content` 后才解析 JSON；不能把单个分片当成完整正文。任一哈希变化从第一页重读，不能混合版本。
4. 旧连接只有 `canvas_get_state` 时沿用原全量读取，不猜不存在的新工具。

`fields` 支持节点和组的公开字段，例如 `title/enabled/content/contentEdited/generation/results/selectedResultId/media/position/width/height/nodeIds/childGroupIds`；精确允许值以错误或工具 Schema 为准。请求字段筛选不会使保护字段重新出现。

## 完整意图提交、服务端自动分批

`canvas_prepare_edit_plan` 的 V1 仅支持普通节点的 `add_node/update_node/update_group/edit_text_content/configure_generation/configure_text_box/connect_nodes/create_group/group_selection`。不包含删除、复制、专用工具节点、封包拆解或付费生成；这些继续走现有专用入口。不要把不支持的操作拆成隐式破坏性替代步骤。

```json
{
  "selectionToken": "当前画布选择凭证",
  "idempotencyKey": "11111111-1111-4111-8111-111111111111",
  "schemaVersion": 1,
  "expectedContentHash": "刚读取的64位contentHash",
  "ops": [
    {"type":"add_node","clientRef":"source","purpose":"resource","nodeType":"text","position":{"x":0,"y":0},"content":"第一行\n第二行"},
    {"type":"add_node","clientRef":"writer","purpose":"generation","nodeType":"text","position":{"x":400,"y":0}},
    {"type":"configure_generation","id":"@writer","config":{"model":"当前目录真实selector","prompt":"整理来源内容"}},
    {"type":"connect_nodes","fromNodeId":"@source","toNodeId":"@writer"}
  ]
}
```

`clientRef` 是新对象别名，引用使用 `@别名`，可先引用后创建；真实 ID 在整个计划准备时确定，`refs` 返回固定映射。显式新 UUID 会规范化并同步映射同计划引用，已有历史 ID 保持原样。标题不能充当 ID。

准备阶段检查可发现的引用、重复、循环、分组、节点/边/组数量与模型配置，并冻结原意图。随后把返回的 `planId/planHash` 传给 `canvas_commit_edit_plan`，服务端执行所有可安全执行的剩余批次；`canvas_get_edit_plan` 查询持久进度。服务重启、断线或选择令牌续签后使用同一计划恢复，不能换键再创建一套图。

**原子性只在每个批次内成立。** `completedBatches/totalBatches/receipts` 明确显示已完成部分；并发编辑或后续校验失败会暂停后续批次，已完成部分保留。每批再次核对权限、模型、结构、媒体与冻结基线；预检成功不保证外部状态永不变化。冲突后读取当前图和计划，保留后来编辑，不自动整体撤销或按旧图覆盖。恢复通过再次提交同一计划完成，当前实现不承诺客户端断开后有常驻 Worker 自动推进。

## 配额与简短回执

| 层级 | 当前上限 |
| --- | --- |
| 普通原子编辑 | 100 项，256 KiB 结构 JSON；专用业务另有显式规格 |
| 完整 V1 计划 | 6000 项，32 MiB UTF-8 JSON；HTTP 包含协议封装上限 34 MiB |
| 计划内部批次 | 99 项业务操作＋1 项私有基线守卫，1 MiB JSON / 240 KiB 结构预算 |
| 持久画布 | 5000 节点、20000 连线、2000 组、16 MiB 结构数据 |
| 手工文本正文 | 200000 字符，支持空串、换行和制表符；禁止 NUL |

`delete_nodes.ids`、`clear_result_history.nodeIds` 等节点数组可到 5000 项，`disconnect_connections.ids` 可到 20000 项；100 项指操作条数，不是整张画布的节点数。数组仍受单次结构字节预算与分组权限约束。V1 计划未提供自动分批删除/清历史；清历史已有 groupId/canvas 范围入口，只能按用户指定范围使用。`canvas_save_assets` 的现有服务端规则为 nodeIds 与 groupIds **合计最多 1000 项**，虽当前公开 Schema 分别声明每数组最多 1000，仍应遵守合计规则。

文本正文与生成正文不计入结构数据配额；手工正文输入限制、完整计划传输限制和生成结果接收是不同边界。Prompt/配置仍计入结构预算。计划自动分批不提高持久文档容量，也不承诺所有 1000 节点/3000 连线的组合都在 32 MiB 内。

`canvas_apply_ops` 和单操作编辑工具可传 `resultMode=summary`，返回当前版本/内容哈希及原提交回执。`targetIds` 表示请求目标，不是精确字段 diff；`committedRevision/committedContentHash` 属于原请求，重放时顶层 `revision/contentHash` 可反映后来文档。按目标使用 `canvas_read_state` 核验；默认 `full` 保持旧客户端完整状态返回。

这些优化减少传给模型的内容。后端仍通过现有权威状态读取、校验和投影执行，不能据此宣称后端 IO 减半、实际 Token 或账单已减少固定比例。

## 准确错误与已生成但响应异常

- `edit_text_content` 修改资源文本或生成文本的当前正文，支持空串/换行；生成 Prompt 始终用 `configure_generation.config.prompt`，不混用。手工正文保留后续迟到生成保护。
- 删除指定结果用 `delete_node_result`，包括当前项和最后一项；清理历史用 `clear_result_history` 的节点/选区/组/整图范围，保留当前结果。未知回执沿原键恢复，不再次清除新产生的结果。
- 编辑错误包含可用的 `reason/opIndex/nodeId/fieldPath/allowedValues`。检查具体字段/对象；未提供允许值时读当前 Schema 或模型目录，不把通用错误解释为插件版本问题。
- `canvas_generate` 响应校验/传输失败或出现 `generation_delivery_pending` 时，先调用 **`canvas_get_generation_request`**，传原 `nodeId/idempotencyKey` 与当前画布选择令牌。查询不依赖原报价有效期，不重发生成、不收费、不改变主结果；已删除或隐藏的目标只返回请求状态，不恢复节点。
- **`canvas_get_generation` 仍是独立资产历史的 resultId 详情工具**，不要与按原请求恢复的 `canvas_get_generation_request` 混用。查询显示原请求未完成时继续按原身份有限查询；结果已成功但未投影时准确报告已有结果和待确认状态，不能换键重做付费任务。
- `canvas_doctor` 分别给出配置、授权、部署开关、契约/服务版本、配额与执行前置状态；`executable=null` 表示尚需目标/请求/运行时核验，不是已证明能运行。工作流、归档开关关闭不等于账号权限不足，也不能通过重新安装插件绕过。

### 节点与 Group 执行开关（V19）

通过 `update_node.patch.enabled` / `update_group.patch.enabled` 设置布尔开关，详情和概览读取 `enabled`；缺省表示开启。组开关只影响本次有效值，不覆盖子节点或子组的局部开关。节点有效开启需自身和全部祖先组均开启。封包根允许切换，隐藏成员仍受保护。首次实际开关写入升级 V19 并原子保存旧文档备份；ZIP 使用 V17，复制和模板保留局部开关。

关闭的节点不创建执行 attempt、不收费；它连接到下游的输入仅在本次运行中移除，持久连线不变，**不递归跳过下游**。下游按剩余输入执行正常校验与估价；不足时在预扣前报原有输入错误。单节点、选区、组和整图运行保持相同规则。新运行冻结相关开关，报价后开关变化须重新准备；已受理请求沿原键查询/恢复，不受之后开关变化影响，也不重新收费。全关闭范围返回 `execution_disabled`，不是权限不足。

大型编辑计划允许 `update_group` 的标题、颜色和 `enabled`，以及专用节点的仅 `enabled` 修改，其他专用能力仍走独立工具。工作流快照继续受 8 MiB 上限约束；1000 节点行为覆盖不代表无限图或任意大正文均可运行。
