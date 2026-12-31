# 单段重拍：选段编辑、审查采用与回拼

当前入口是 `canvas_video_retake`，提供 `prepare`、`inspect`、`assemble`。顶层用 `canvasId`、`action` 和 `input`，每次写入前固定一个 `requestId`。按当前账号可用的模型和源片能力执行。

## 能力边界

- 一个来源视频、原片内一个 2—30 秒连续区间、一条真实 `video_edit` 路线。重拍是用视频编辑模型重新创作选段，文字只表达机位/动作等意图，不是精确角度硬参数。
- 不包含向前延长片头、自动对口型、多段自动重拍或球体机位控制。普通续写、音频参考和同时生成声音不能当作这些能力的证据。
- 原视频节点及主结果不覆盖。只创建独立工作流；采用结果后另建静态剪辑草稿，最后由用户确认合成。未选区不交给 AI 修改，但回拼会重新编码，不承诺字节级无损。

## 1. 创建工作流，不生成

读取画布和当前原视频的稳定媒体、选中结果；需要已上传且精确保存的原件。明确 `[startUs,endUs)`、文字意图和声音选项。通过真实模型目录选择 `purpose=generation`、当前账号可用的固定路线和合法视频编辑参数，不按模型名称猜能力，不用续写或视频抠像代替重拍。

调用 `canvas_video_retake(action="prepare")`，外层 `canvasId` 与 `input`；输入的 `schemaVersion=1`、固定 `requestId`、`source={nodeId,resultId?,media}`、范围、完整 `videoConfig`、`billingAccount`、`audioMode` 遵循实际工具 schema。保存完整输入再提交。来源只用稳定媒体引用，不提交播放器 URL、当前播放位置或伪造元数据。

服务端冻结原片并创建独立资源、裁切工具及视频编辑草稿；原声选项按实际音轨创建既有音画分离/取原声关系，无音轨时不虚构音频。准备会读取原件证据，但不运行裁切、AI 或合成。保存 `preparationRequestId`、节点/组 ID、范围和原件事实；重读画布核对，不把返回 ID 当运行成功。

## 2. 沿既有工作流报价和运行

需要预估费用时按 `canvas_quote` 的工作流范围核对钱包和预算。先执行必要的裁切或原声准备节点，已授权整组运行时使用 `canvas_run_workflow`，保存原键、范围和 `runId`，调用 `canvas_wait_run(kind="workflow")` 检查执行和交付。

- 不能把“创建工作流”的授权当成付费生成授权。准备时记录的账户用于模型准入，不代替执行时对实际冻结钱包和价格的确认。
- 下游必须读取本次运行交付的真实裁切产物，不能拿旧历史视频或仅 planned 时长宣称已裁切。
- 按 `runId` 查询真实终态及媒体交付；关闭页面不取消后台运行。合成失败不重发 AI，未知生成不换键再扣费。

## 3. 检查候选并人工采用

使用原 `input.preparationRequestId` 调用只读 `canvas_video_retake(action="inspect")`。服务端返回原准备、候选的精确 `resultId/media`、可采用状态及具体不可用原因；客户端传来的任意媒体不等于合格候选。

展示原片对应选段和候选原件，让用户确认内容。结果短于选段则保留结果并阻止回拼，不自动补黑、变速、缩短原片或再生成。长于选段时明确说明只使用候选头部的选段时长，需要额外确认，不能静默裁去尾部。

用户确认后，用**独立的固定 requestId**调用 `canvas_video_retake(action="assemble")`；传原 `preparationRequestId`、精确 `resultId/mediaId`、`confirmed=true`、必要的 `confirmHeadOnly=true` 和明确输出比例/分辨率/帧率/背景。v1 输出仅支持工具声明的五种画幅、720p/1080p、30 fps 与六位背景色，建议显式提交 `fps:30`；回执背景hex按服务端既定规则为小写，原请求身份与payload不因此改变。确认回执中的 `requestId/preparationRequestId/resultId/mediaId/output` 与实际冻结请求绑定；只收到一个非空节点 ID 不足以认定采用成功。

回拼草稿的画面顺序是原片前段、已确认候选、原片后段；声音选择沿原准备，原声保留必须有真实音轨证据。v1 仅支持已确认音画起点与完整时长相同的原声；不支持时明确拒绝，不能截短尾声、补静音或自动改用静音来冒充完整保留。调用仅创建静态剪辑草稿，不渲染、不运行上游。重读确认后，用户明确同意成片再调用现有 `canvas_run_workflow(scopeKind="video_composition")`，按原 run 查询恢复。

## 恢复与并发

- prepare、assemble 各自保留完整原 payload 和请求 ID。网络/DB/媒体未知继续原键恢复，不凭错误文字推断未受理。
- 仅 `CANVAS_VIDEO_RETAKE_REQUEST_REJECTED` 表示失败回执已持久，确定本次 prepare 或 assemble 未提交建图；说明原 reasonCode，让用户明确更正后再发新请求。其他原因码不是这个终态，尤其 `WIRE_INVALID`、`IDEMPOTENCY_CONFLICT`、`REQUEST_UNCONFIRMED`、`PREPARATION_NOT_CONFIRMED` 不能当成未受理；不会自动换键。已进入 prepared 阶段的未知提交仍恢复原命令。
- 完成回执只用于查询/定位；已删节点或已撤销产物不得原键复活。用户明确开始新一段时先保留旧记录，再建立独立新请求。
- 站点、账号、授权、原件、结果、路线与时间段的变化都不能混入原操作。缺权限、缺能力或未同步应说明真实原因，不能删除重建/提高权限绕过。
