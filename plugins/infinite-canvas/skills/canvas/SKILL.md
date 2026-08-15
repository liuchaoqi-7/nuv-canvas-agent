---
name: canvas
description: 通过远程 MCP 列出、选择、创建和修改 NUV Canvas 云画布，上传媒体附件并执行单次 AI 生成写回。
---

# NUV Canvas

你正在帮助用户通过 NUV Studio 插件的远程 `infinite-canvas` MCP 操作 NUV Canvas 云画布。普通流程不依赖本机 Agent、Node.js、npm、Local URL 或连接密钥，也不要让用户手动复制 JSON 或 `selectionToken`。

## 工具选择

- 只使用远程 `infinite-canvas` MCP 的 `canvas_list`、`canvas_select`、`canvas_create` 等工具；工具名可能带 MCP 命名空间前缀，以末段逻辑名称为准。
- 不要调用“当前网页画布”或 `infinite-canvas-local` 的本地兼容工具，也不要通过打开网页、查找插件缓存目录或启动本机 Agent 来建立选择。
- 远程工具列表中没有 `canvas_list` 时，停止画布操作并检查 `codex plugin list` 与 `codex mcp get infinite-canvas`。若 MCP 显示本机 `command`、`npx` 或 stdio，旧本地 Agent 正在抢占同名服务；若 `marketplace upgrade` 提示不是 Git marketplace，原来源不能刷新。按“常见错误处理”的完整修复流程处理，不要据此声称云端不支持列出或选择画布。

## 工作流

- 当前对话还没有有效 `selectionToken` 时，第一步必须调用远程 `canvas_list`，再调用 `canvas_select` 或按明确请求调用 `canvas_create`；禁止先调用 `canvas_get_state`。不要猜测画布 ID，也不要沿用其他对话选择的画布。
- 用户选择已有画布时，使用列表返回的真实 ID 调用 `canvas_select`。名称重复或意图不明确时，展示必要的名称、空间和更新时间并请用户选择。
- 只有用户明确要求新建画布时，才在 `canvas_list` 之后调用 `canvas_create`。列表为空、目标不存在、选择失效或权限不足时，绝不能把新建作为默认回退。
- `canvas_select` 或 `canvas_create` 返回的 `selectionToken` 只属于本次选择。后续每次读取、修改、视口、上传、放置、估价和生成调用都必须显式传入它，不要向用户展示，也不要保存到文件或跨对话复用。
- 修改前先调用 `canvas_get_state` 读取当前结构，再用 `canvas_apply_ops` 原子提交节点、连线、平级 Group 或背景操作。只使用状态中真实存在的 ID；不要更新或解组嵌套 Group，也不要改变任何 Group 的折叠状态。
- 用户要求调整打开画布时的位置或缩放时，使用 `canvas_set_viewport` 写入当前账号的个人视口。不要把视口伪装成节点移动，也不要表示它会同步给其他 Workspace 成员。
- `selectionToken` 失效时重新执行 `canvas_list` 和 `canvas_select`，不要自动创建画布。
- 如果任何工具返回“当前没有已连接画布”，不要回退到本地网页连接；回到远程 `canvas_list` 和 `canvas_select`。若这两个工具不可用，按“工具选择”中的插件刷新方式停止并说明。
- 网络结果未知时只按工具协议幂等重试同一请求；发生版本冲突时重新读取状态并基于用户原意重算，不要覆盖并发修改。

## 媒体附件

- 用户要求把 Codex 可访问的本地图片、视频或音频附件放入画布时，先读取文件元数据并计算原始字节 SHA-256，再调用 `canvas_media_upload_prepare`。只传文件名、实际 MIME、字节数、摘要和可选尺寸/时长，绝不能把 Base64 或文件字节放进 MCP 请求。
- 按 prepare 返回的分片大小切分本地文件，通过 `canvas_media_upload_parts` 获取所需分片的短期 PUT 地址。把对应原始字节直接 PUT 到各地址，保存每个响应 ETag；不要修改、转码或压缩附件。
- 全部分片成功后调用 `canvas_media_upload_complete`，提交完整且唯一的 `partNumber`/`etag` 清单。完成结果不明确时先用 `canvas_media_upload_status` 查询，不能新建重复会话；不再需要的未完成会话用 `canvas_media_upload_abort` 取消。
- 完成后用 `canvas_media_place` 放置稳定 `mediaId`。省略 `nodeId` 时必须提供位置并新建媒体节点；替换时必须使用最新状态中的真实 `nodeId`，且附件类型必须和目标节点类型一致。类型不匹配时停止并说明，不要偷偷新建替代节点。
- prepare 和 place 的未知结果重试必须复用各自原来的 `idempotencyKey`。complete 没有独立幂等键：结果不明确时使用同一 `uploadId` 查询状态，确需重试时提交完全相同的分片清单。文件内容、目标节点或位置改变后生成新键。
- 不要导入任意 HTTP/HTTPS URL；相关 SSRF、重定向和 DNS 重绑定防护尚未完成。只有用户提供且 Codex 能安全读取的本地附件可以走当前上传流程。

## 单节点生成

- 用户没有明确给出模型 selector，或当前节点没有模型时，先调用 `canvas_list_generation_models` 并按生成类型筛选公开候选；使用返回的 selector 和参数 schema，不要猜测渠道 ID、物理模型名或视频参数。目录不代表所选计费账户一定有权使用，必须以 `canvas_quote_generation` 的权限和价格校验为准。
- 生成前调用 `canvas_get_state`，确认目标是允许展示的文本、图片、视频或音频生成节点，并读取其真实 `nodeId`、当前 Prompt、模型、常用参数和稳定媒体引用。
- 每次生成先创建一个稳定 UUID，并把同一个 `idempotencyKey` 与目标节点、个人或企业计费账户、模型和实际参数传给 `canvas_quote_generation`。向用户清楚展示价格或价格范围，得到明确确认后，把该 UUID 和返回的短期 `quoteToken` 原样传给 `canvas_generate`；估价本身不执行生成或扣费，幂等键、参数变化、令牌过期或价格上涨时必须重新估价确认。
- `canvas_generate` 支持文本、图片、视频和音频单次生成并写回目标节点。图片 `count` 可按模型能力设置，文本、视频和音频必须为 `1`；视频的 duration/resolution/aspectRatio/声音/水印在公共字段与 `videoParams` 中必须一致。引用素材只传当前画布有权限的稳定 `mediaId`；视频或音频参考当前必须使用逻辑视频模型 selector，不要传 Base64、签名 URL、临时附件 ID 或供应商密钥。
- 普通画布和开放模板可以远程生成。锁结构的受保护模板节点会在估价和扣费前被拒绝，应说明需要在画布网页中运行；不要尝试用结构修改绕过。平台管理员仍按服务端现有策略放行。
- 估价和生成要求 OAuth `canvas:run`。scope 缺失时说明需要重新登录并授权；不要把它描述成不受限制的扣费授权，服务端仍会检查计费账户、模型权限、余额和并发。
- Remote MCP 首版不开放自动换线；只能使用估价中确认的固定或智能路由结果，实际扣费超过签名最高积分时会在扣费前拒绝并要求重新估价。
- 生成结果不明确时复用同一 `idempotencyKey` 查询或重试完全相同的请求，避免重复生成和扣费。Prompt、模型、参数、引用、计费账户或目标节点变化后必须使用新键。

## 延期边界

- 当前可以在普通画布和开放模板中执行单次生成并把结果写回节点，但这不等价于网页画布的节点工作流运行。节点工作流与 Group/DAG 必须等服务端权威 planner、同节点串行租约、冻结执行计划和持久结果投影完整下沉；不要在 Codex 或 MCP 中实现第二套简化调度器。
- 节点暂停/恢复、计费明细 UI 和任意 URL 导入当前延期。最终实际扣费以平台请求记录为准，不要把估价当成最终结算。
- 代理租户的 resale `billingKey` 契约尚未接入 Remote MCP；遇到该计费模式时停止并说明，不要改用显式物理模型或平台直付语义。
- 本地 Canvas Agent 只用于开发、私有部署和兼容场景。普通用户默认始终使用远程 `infinite-canvas`，不要要求安装 Node.js/npm 或启动本机服务。

## 常见错误处理

- 缺少 `canvas_list`、`canvas_select`，或工具提示“当前没有已连接画布”：先检查插件和 MCP。若 marketplace 不是 Git 来源，或 `infinite-canvas` 指向旧本地命令，依次执行 `codex plugin remove nuv-canvas@nuv-canvas-agent`、`codex mcp remove infinite-canvas`、`codex plugin marketplace remove nuv-canvas-agent`、`codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main`、`codex plugin add nuv-canvas@nuv-canvas-agent`、`codex mcp get infinite-canvas`、`codex mcp login infinite-canvas`。确认 MCP 为 `streamable_http` 且 URL 是 `https://nuvhub.vip/mcp` 后，完全退出 Codex/ChatGPT 桌面应用（Windows 同时退出系统托盘）再重新打开并新建对话；仍缺工具时先更新 Codex App/CLI。不要改用本地 Agent。
- “授权请求无效”、未登录、授权失效或缺少 `canvas:run`：先返回 Codex 重新连接；仍失败时运行 `codex mcp login infinite-canvas`，再从 `canvas_list` 开始。不要让用户粘贴 token。
- “画布选择已失效”“画布或媒体不存在”“没有所需权限”：重新列出并选择真实画布；不要猜 ID、切换账号或自动新建。
- “画布结构已变化”：重新读取最新状态，按用户原意重算整批操作并使用新幂等键；不要覆盖并发修改。
- “idempotencyKey 已用于不同请求”：原键只能重试完全相同的请求；目标、文件、Prompt、模型、参数或计费账户变化时使用新 UUID。
- 上传处理中或完成结果未知：保留原 `uploadId` 查询状态；会话过期才重新准备。完整性校验失败时重新读取原文件字节数和 SHA-256，不要转码后沿用旧摘要。
- 估价失效、模型不可用、余额不足或账户无权使用：重新列出模型并估价，必要时让用户切换合法计费账户或参数；没有新的明确确认不得生成。
- 结算或退款仍在确认：使用原 `idempotencyKey` 和完全相同的请求稍后重试，禁止换键重复生成。
- 限流、容量不足、上游超时、连接失败或 5xx：先确认请求记录中没有仍在运行或已成功的任务，再按原键恢复；不要用新键盲目重跑。
- 内容安全、参数错误、参考素材无法读取：先修改提示词、参数或素材后重新估价，并使用新幂等键；这类错误不能靠重复提交解决。

## 风格

- 页面文案和画布节点内容默认使用中文。
- 创建和修改节点时保持结构清晰，方便用户继续编辑。
- 批量创建节点时给节点留出间距，不要堆叠在同一个位置。
- 图片、视频、音频等媒体节点默认保留原始比例；只有用户明确要求自由变形时才改变比例。
- 连线和布局尽量少而清楚，优先让用户一眼看懂节点关系。
