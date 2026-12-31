# 大画布读取、编辑与恢复

## 分页阅读

1. `canvas_get_state` 传 `canvasId`，默认 `view="overview"`。按 `offset` 与 `limit` 分页。定位具体节点后改读 `view="details"`，传 `nodeIds`、`groupIds` 或所需字段。只在确需整图时用 `full`。
2. 概览续页使用前页的 `contentHash`、`queryHash`、`nextOffset`，保持原始画布、筛选、顺序和视图。

```json
{"canvasId":"<画布ID>","view":"overview","offset":20,"limit":20,"expectedContentHash":"<contentHash>","queryHash":"<queryHash>"}
```

3. 详情按字节给出 `content`，将 `nextContentOffset` 传入 `contentOffset`。另把前页 `payloadHash` 传给 `expectedPayloadHash`。下例数字仅示意，实际偏移以回执为准。按顺序拼完再解析 JSON。更改目标或内容版本时重新读该部分。

```json
{"canvasId":"<画布ID>","view":"details","nodeIds":["<原节点ID>"],"contentOffset":32768,"expectedContentHash":"<contentHash>","queryHash":"<queryHash>","expectedPayloadHash":"<payloadHash>"}
```

## 提交编辑

`canvas_get_editing_capabilities` 可列出支持的操作，传 `operation` 取得完整字段和嵌套规则。通过 `canvas_apply_ops` 原子写入 `ops`，单批 1–100 项。默认 `resultMode="summary"`。同一批内保持依赖顺序，跨批复读真实目标 ID 和位置。复杂项目按可独立验收的组提交，不能把多批描述成一次原子事务。常见流程也可用 `canvas_build_workflow_blueprint`。

- 只断线用 `disconnect_connections`，不要为断开连接删除节点。封包只依赖公开组端口，保留隐藏内容。
- 撤销使用原编辑键作为 `targetIdempotencyKey`，另建操作键，单独提交 `type="undo_edit"`。撤销画布编辑不撤销账务。
- 编辑冲突时先核对权威数据。响应丢失时先使用原业务参数和键恢复，别把现在的版本填成上次的提交依据。

## 等待和产物核对

| 操作 | 恢复方式 |
|---|---|
| 单节点生成 | `canvas_control_run(action="get_generation")` 传原 `canvasId`、`nodeId`、`idempotencyKey` |
| 组、选区、节点工作流或合成 | `canvas_wait_run(kind="workflow")` 传 `runId`，必要时用 `canvas_control_run(action="get")` |
| 创作中心应用 | `canvas_wait_run(kind="creative_app")` 传原 `taskId`，优先沿用 `waitArgs`，保留原交付设置 |
| 站内助手 | `canvas_assistant(action="status")` 传 `turnId` 和进度序号 |
| 镜头实拍 | `canvas_scene3d_shots` 用 `get_job` 或 `get_result`，保留 `shotId`、`revisionId`、`requestId` |

收到超时回执不代表生成失败。客户端单次超时较短时，可用 `timeoutSeconds=20` 多次延续原等待。核对 `settled` 和实际产物。生成历史由 `canvas_generations` 查询。

使用 `canvas_inspect_media` 时，`contactSheet=true` 的拼图按 `previews[].cells[]` 中从 1 开始的 `cell`、`itemIndex`、`frameIndex` 识别，不按成功数量重排。`available=false` 的格子不能算质检通过。视频质检用临时帧，需要真正保存截图才用 `canvas_media_transform(operation="video_frame")`。

## 节点和组开关

通过 `update_node.patch.enabled` / `update_group.patch.enabled` 设置布尔开关，详情和概览读取 `enabled`；缺省表示开启。组开关只影响本次有效值，不覆盖子节点或子组的局部开关。节点有效开启需自身和全部祖先组均开启。封包根允许切换，隐藏成员仍受保护。首次实际开关写入升级 V19 并原子保存旧文档备份；ZIP 使用 V17，复制和模板保留局部开关。

关闭的节点不创建执行 attempt、不收费；它连接到下游的输入仅在本次运行中移除，持久连线不变，**不递归跳过下游**。下游按剩余输入执行正常校验与估价；不足时在预扣前报原有输入错误。单节点、选区、组和整图运行保持相同规则。新运行冻结相关开关，报价后开关变化须重新准备；已受理请求沿原键查询/恢复，不受之后开关变化影响，也不重新收费。全关闭范围返回 `execution_disabled`，不是权限不足。
