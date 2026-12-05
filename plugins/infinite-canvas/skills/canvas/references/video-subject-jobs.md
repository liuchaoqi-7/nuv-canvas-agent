# 视频主体编辑：独立持久作业

只在当前目录真实公开 `canvas_video_subject_job_*` 且 availability 确认可用时使用。新作业不使用旧 `videoTool.schemaVersion=3` 静态草稿、普通生成节点或工作流替代。源码已接线不等于模型/路线/价格已配置，本轮未运行模型或付费验收。

## 1. 明确适用范围

- 当前只支持平台个人直付、单关键帧、完整 CFR 视频；组织/代理计费明确拒绝，不自动切钱包。
- 沿真实服务端预检核对来源尺寸、时长、格式、帧时序等限制；超规格明确说明，不截短或降采样冒充整段处理。
- 三种操作为 `remove_subject / modify_subject / replace_subject`；后两种需要明确指令，替换可引用已授权真实原图。提示词/参数需在 prepare 前确定，不事后改已审查请求。
- SAM2 准备免费不代表供应商生成免费。输出静音，不保证未编辑区域每个像素完全不变。

## 2. 权威源帧与原件标注

所有工具按当前 Schema 传 `{selectionToken,input:{...}}`，先读取画布与真实 sourceNodeId/sourceMediaId、权限和保存状态。

1. `canvas_video_subject_job_availability` 的 input 为 `{sourceNodeId}`。缺模型、worker、路线、正价或账户能力时停在明确说明，不提高权限、安装模型或换收费渠道。
2. 用户按时间轴选帧时，`canvas_video_subject_job_source_frame_create` 传 schemaVersion=2、独立稳定 requestId、sourceNodeId、sourceMediaId、**timeUs（微秒）**。服务端按全部原生 PTS 精确选择最近真实帧，等距选较早帧；普通用户不用填写技术帧序号。schemaVersion=1 + 明确 frameIndex 仍按原语义支持，与 timeUs 互斥；旧请求不能追加字段，不可用浏览器 currentTime×fps 猜序号。
3. 响应未知用原 `source_frame_get` 读取；这是 request 模式的免费采帧，只有按原完整参数和同键恢复，不能换键重新采帧来绕过未知状态。服务端 `ready` 回传源媒体、帧序号、实际 PTS/timeBase、PNG原件及 evidenceSha256。
4. 下载/预览只读该原件；在相同原像素尺寸绘制选择区域。原视频与源帧不改写。上传 PNG 原件取得稳定 selectionMediaId；浏览器二值 RGB/RGBA PNG 使用显式 `selectionEncoding:"opaque-binary-png-v1"`，要求不透明且严格黑/白等通道像素，不用透明背景冒充黑色。
5. 新 `prepare` 使用 **schemaVersion=2**，包含原 sourceFrameRequestId/sourceFrameEvidenceSha256、服务端返回的 evidence.frameIndex、selectionMediaId、selectionMode=`single-keyframe-v1`、操作、完整prompt、watermark、结果位置以及可选referenceMediaId/seed。不要用请求的 timeUs 计算 frameIndex。新作业用另一稳定requestId。旧schema1只用于已受理原请求精确重放，不能借升级添加字段。

## 3. 人工时序审查与费用确认是两件事

1. prepare 受理后只按原 requestId 查询，关闭网页不重建任务。等待 `mask_ready`，用 `canvas_video_subject_job_mask_preview` 读取完整时序蒙版原件。
2. 必须让用户对照完整来源视频审查跟踪区域，不把静态 PNG、抽帧或助手判断冒充完整人工审查。用户明确接受后，`review` 传 schemaVersion=1、requestId、稳定reviewId、真实maskMediaId/maskManifestSha256和accepted=true。
3. 从 availability 选择真实 routeId/routeVersion，确认个人钱包，再 `quote`：schemaVersion=1、requestId、billingAccount=`personal`、reviewId及路线版本。不得编造零价格。
4. 向用户展示原报价 maximumCredits、计价数量/单价、静音输出及费用账户；费用授权与蒙版审查分开。确认后 `create` 原样传 schemaVersion=1、requestId、billingAccount、quoteId、inputHash、maximumCredits。不同计划/报价不能沿用旧确认。
5. 报价过期不自动续价或支付。Create 响应未知沿原请求查询，不重新预扣；存在原供应商受理身份时绝不重发付费生成。

## 4. 恢复、取消与交付

- `get/list` 读取真实账本。`submission_unknown / review_required` 不等于未受理或可退款，不换请求、不手工填taskId；`recover` 仅用于服务端支持的原供应商回执恢复，不是万能重试按钮。
- 只有 `canCancel=true` 才可取消未提交作业；不承诺撤回已受理供应商请求。
- `provider_succeeded` 不是原件保存完成，`media_saved` 不是画布交付完成。必须 **delivered + deliveryConfirmed** 后重读画布核对结果。结果后来被用户删除，不用恢复操作复活节点。
- 来源或权限变化后不能用旧请求取得本来不可读的原件；保留原日志与真实错误，不删记录解除门禁。
- API、MCP、worker、网页和迁移源码已接。真实数据库/存储/模型/供应商/浏览器全链验收未执行，当前不承诺可投入生产。
