# 视频剪辑时间线：只读计划与原子应用

这两个工具只编辑已有 `video_composition` 配置，**不渲染、不启动上游生成、不收费**。无需打开网页。不能把编辑回执当作成片完成。

## 调用顺序

1. 选择画布，读取 `canvas_get_state`，取得可见剪辑节点、当前轨道/片段 ID、来源及连线。
2. 调用 `canvas_plan_video_timeline_edit({selectionToken,nodeId,operations})`。返回权威 `before`、预期 `after`、按稳定 ID 汇总的 `diff` 和剪辑 `expectedRevision`。计划不创建持久请求，也不改变配置。
3. 向用户展示差异，明确确认后调用 `canvas_apply_video_timeline_edit({selectionToken,nodeId,operations,expectedRevision,idempotencyKey})`。保留计划的完整 operations；`expectedRevision` 不是外层画布 revision。
4. 成功后重新读取画布核对。返回的 `appliedRevision` 是原编辑版本，`replayed=true` 的 before/after 是原冻结计划，并不覆盖或代表之后的用户编辑。`changed=false` 表示没有配置变化；不提交空 configure，不产生新剪辑 revision。

网络结果未知时保留**同一个键和全部原参数**，可重新选择画布续签 selectionToken；不要按新时间线重新计算后用旧键提交。服务端持久保存冻结配置，Collab 使用原 configure 身份恢复，不重复裁切/分割或覆盖后来编辑。同键不同输入明确拒绝。明确的 revision 冲突需要重新 plan、确认并为新的编辑使用新键。变更可使用回执的 `editIdempotencyKey` 请求既有 `canvas_undo_edit`；无变化回执没有可撤销的配置写入。

## operations（按数组顺序执行，最终配置整批校验）

所有时间均为**整数微秒**，不是秒；音量为千分值，不是 dB。最多 100 个操作、8 条轨道（画面/音频各最多 4）、100 个片段、12 个来源；时间线不超过 600 秒。V1 片段至少 33333µs，V2/V3 至少 16666µs，保留当前 schema，不因短片段自动升级。

- `insert_clip`：`trackId, clip`。新轨道另传 `trackKind:"visual"|"audio"`，追加到末尾；已有轨道不能改类型。`clip.id` 显式给出并在重试保留，传 `timelineStartUs,sourceStartUs,durationUs`。来源二选一：已直连剪辑节点的可见 `sourceNodeId`（sourceType 可为 node/workflow_result）；或当前画布已公开的稳定媒体 `sourceType:"media",sourceId,mediaId`。来源须符合轨道类型，不能伪造媒体、URL 或提取封包隐藏成员。默认 contain、不透明度1000、音量1000、不静音；可显式传合法 fit/opacityPermille/volumePermille/muted。
- `trim_clip`：`clipId,sourceStartUs,durationUs`；改变源内区间，保持时间线起点，不推移其他片段。
- `split_clip`：`clipId,newClipId,offsetUs`；offsetUs 是相对片段起点的偏移；左段保留旧 ID，右段使用新 ID、同步递增源偏移，两段都满足最短时长。
- `move_clip`：`clipId,timelineStartUs,toTrackId?`；绝对移动，可移入已存在的同类型轨道，不自动创建轨道或移动别的片段。
- `ripple_delete`：`clipId`；删除片段，仅将**同轨**起点不早于被删片段终点的后续片段左移其时长，原有其他间隙及其他轨道保留。不是全时间线波纹删除。
- `set_volume`：`clipId,volumePermille`，范围0–2000，1000是原音量，0是真正的零音量。
- `set_muted`：`clipId,muted` 或 `trackId,muted`，不可同时指定两种目标；false 明确取消静音。
- `set_fit`：`clipId,fit:"contain"|"cover"`，仅用于画面轨道。

V1/V2 同轨最终不可重叠；V3 仅允许独立参考中精确定义的转场重叠。禁止负数/越界时间、重复 ID、不存在的片段、错误媒体类型或未连接节点。不会静默吸附、压缩间隙、换来源、改输出规格、改其他节点、改 Group 或渲染旧结果。

## 未支持

V1/V2 保持旧协议，不支持转场或变速；不得向旧版本编造 speed/transition/transform。只有显式升级到 V3/V18 并且实际工具目录/新写开关已开放，才使用 `video-timeline-v3.md` 中的 V3 操作。发现已有配置携带不能由共享 configure 保留的字段时拒绝编辑，而不是丢弃。

plan 是编辑合法性与差异预览，不是渲染 readiness：允许引用尚未生成的上游草稿，不能宣称源媒体已生成、帧精确可解码或足够长。执行合成必须走独立的既有确认流程，不包含在本任务中。

## 网页接线

- POST `/api/canvases/:id/video-compositions/:nodeId/timeline/plan`
- POST `/api/canvases/:id/video-compositions/:nodeId/timeline/apply`

网页和 MCP 调用相同 service/Collab 原子配置路径；网页用户不得传入内部 principal、冻结配置或新 revision。HTTP 请求严格拒绝未知字段。

## 共享配置与网页观察契约

共享 Collab `configure_video_composition` 按稳定轨道 ID 保留既有 `name` / `magnetic`，包括空名称和 `false`；`muted:false` 仍解除静音，不从旧轨道回补。调用方不能借此传入新的轨道元数据字段。省略名称的旧轨道不会自动得到新名称或磁吸默认值；`previewCollapsed` / `timelineCollapsed`、原 schema 与输出配置保持。网页归一化音量保留 0–2000，透明度仍为 0–1000。

被动回显与主动新增来源必须分开：

- root 被动 Effect 调用 `reconcileCanvasVideoCompositionSources(composition,nodeId,nodes,connections,[])`；它只清理失效来源，保留空轨和间隙，不把缺失的来源记录解释成新插入。
- V2 写开关关闭时被动清理调用 `pruneCanvasVideoCompositionSources(composition,nodeId,nodes,connections,true)`，保留空轨。
- 用户主动新增连线时，reconcile 第五参为本次新增的稳定 connection ID 数组，只为这些来源插入一次。不得在重载/远端回显时把全部现有连线传入。
- 既有四参数 reconcile / prune 调用仍保留旧契约；显式新建剪辑可以沿用。实际 root 及连线动作接线由主代理负责，不能仅以 HTTP 成功验收网页链。
- `workflow_result` 来源仍为已连接节点，不能在回显时改写成 `node`。root 的既有合成输入检查须接纳这两种节点来源后沿用原来源冻结；这不授权本 timeline 工具发起合成。
- 网页插入列表直接读取当前项目 Store 的真实连线与可见节点，排除 provenance 关系边；删除最后一个片段导致来源表为空后仍可显式重新插入，不用通过重新连线或恢复旧片段绕过。

网页来源现在明确区分 `node | workflow_result` 与 `media`，不把独立 `mediaId` 解释为节点 ID。normalize、云文档读取/保存、Yjs 回显和模板复制保留 direct-media；复制只重映射来源/轨道/片段 ID，不凭空创建来源节点，也不改原件 ID。云引用沿既有 `generation-composition:${sourceId}` 保存。素材列表可选择当前剪辑来源表中的独立原件，插入仍传 `sourceType:"media",sourceId,mediaId`；不会把临时签名 URL 写入配置或 journal。configure 仍完整替换来源注册表，明确删除最后一个使用该原件的片段后，不从旧历史自动恢复来源。

编辑网页复用已有授权 media manifest 读取原件、文件名、时长及封面；未获得时长时保持未知。分享/模板只读 resolver 仅取 thumbnail/poster，不因访客已登录而改用原件接口；没有公开原件播放权限时明确提示仅有封面。账号/画布切换取消旧请求，不接受迟到 URL；回显/回调对象变化不重建读取定时器。URL 不参与素材身份或成片变脏判断。

root 的合成冻结读者使用 `source.type === "media"` 分支：直接冻结 `{type:"media",mediaId}`，不要求连线、不制造 workflow 依赖；node/workflow_result 路径继续原有连线、节点和已上传原件校验。`dependsOn` 与节点媒体 hydration 先排除 direct-media。主线程已确认完成接线；源码接线不等于实际合成验收，回归尚未运行。

已编写独立真实 PostgreSQL Collab 回归（媒体 BIGINT 校验、原子拒绝、重载、同键重放、后续清空后的旧回执恢复）及网页 Yjs 重载/被动回显回归，尚未执行测试或构建。

## 网页精确编辑入口

剪辑节点工具栏的「预览并应用时间线编辑（不合成视频）」打开独立面板，沿用当前片段选择和画布主题。可切换片段、选择已连接来源或当前剪辑中的独立原件，用秒制表单填写裁切/分割/移动，设置同轨波纹删除、0–200% 音量、片段/轨道静音和画面 fit；发送前转成整数微秒/千分值。面板展示逐片段 before/after 和轨道变化，必须点「确认应用」才提交，不使用 JSON 框替代编辑 UI。

Root 仅需提供可选 `timelineEditContext:{canvasId,prepare:(signal:AbortSignal)=>Promise<void>}`；prepare 必须冻结当前文档并取得精确持久 checkpoint，不是普通 ACK。只读/模板预览传 undefined。首次 plan/apply 使用 prepare 并核对剪辑 revision；变更后的预览失效。HTTP 返回后仅等待协作权威回显，禁止把 plan.after 整图覆盖 Store。

应用前按站点/账号/画布/节点将原键、operations、expectedRevision 和计划写入 localforage IndexedDB，并读回确认；Web Locks 防止其他窗口替换未确认请求。读取已有 journal 后只自动恢复原请求一次；网络、超时、5xx、错误回执和幂等身份冲突保留原记录，再次恢复仍复用原键，不重新 prepare、不重算或渲染。仅服务端明确拒绝的请求允许用户清除后重新预览。真实账号/权限变化停止当前请求，但不删除恢复记录。

网页 API 模块提供 `planVideoTimelineEdit(canvasId,nodeId,{operations},{expectedUserId,signal?})` 和 `applyVideoTimelineEdit(canvasId,nodeId,{operations,expectedRevision,idempotencyKey},{expectedUserId,signal?})`。HTTP 不接受 selectionToken/nodeId/grantId 正文字段；MCP 才使用 selectionToken 与 nodeId。

## V3 能力

显式 V3/V18 的真实变速与相邻交叠淡化见 [video-timeline-v3.md](video-timeline-v3.md)。旧 V1/V2 仍不接受这些字段；不应把旧版本限制描述成所有版本都未实现。
