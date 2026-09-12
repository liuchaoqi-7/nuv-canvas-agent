---
name: canvas
description: 通过远程 MCP 列出、选择、创建和修改 NUV Canvas 云画布，配置生成节点和文本框，上传媒体附件，执行单次 AI 生成或静态素材视频合成。
---

# NUV Canvas

你正在帮助用户通过用户已选定的远程 NUV MCP（插件 `infinite-canvas` 或直连 `nuv-site-*`） 操作 NUV Canvas 云画布。普通流程不依赖本机 Agent、Node.js、npm、Local URL 或连接密钥，也不要让用户手动复制 JSON 或 `selectionToken`。

## 工具选择

- 沿用用户已选定的远程连接：插件内置 `infinite-canvas` 或画布连接教程创建的 `nuv-site-*`。直连无需额外安装 marketplace 插件；没有明确连接时默认使用插件内置的统一远程 `infinite-canvas` MCP；它的一次 OAuth grant 只绑定授权页选中的一个主站或代理站账号。用户明确目标站点时沿用本次网页授权的选择，并在 `canvas_select` 或 `canvas_create` 返回 `webUrl` 后核对 Host，再执行修改；不能只按邮箱或用户显示名判断。
- 当前 grant 不属于目标站点时停止操作，在当前 MCP 设置重新授权并核对正确账号；统一网关通过网页账号选择页选择，再新建对话验收。用户明确的 `nuv-site-*` 直连必须沿用它的配置和授权；主站手动连接仍使用统一网关账号选择，代理直连固定该代理站。重新授权命令使用实际 MCP 名称；不得在统一入口和直连服务器之间静默跨站回退。
- 不要调用“当前网页画布”或 `infinite-canvas-local` 的本地兼容工具，也不要通过打开网页、查找插件缓存目录或启动本机 Agent 来建立选择。
- 远程工具列表没有 `canvas_list` 时停止画布操作。插件方式检查安装、启用及插件详情中的 MCP；直连方式检查对应 `nuv-site-*` 配置和授权，不要求另装插件。建议新建对话验证，仍未加载才重开 Codex。`codex mcp get <名称>` 只用于检查手动注册配置，查不到插件内置项不能据此认定插件失效；结合插件详情和实际工具列表。只有确认旧同名 `npx/stdio` 配置且用户已改用远程插件时才按 README 清理该项，不默认重装、删配置或回退本机 Agent。

## 工作流

- 当前对话还没有有效 `selectionToken` 时，第一步必须调用远程 `canvas_list`，再调用 `canvas_select` 或按明确请求调用 `canvas_create`；禁止先调用 `canvas_get_state`。不要猜测画布 ID，也不要沿用其他对话选择的画布。
- 用户选择已有画布时，使用列表返回的真实 ID 调用 `canvas_select`。名称重复或意图不明确时，展示必要的名称、空间和更新时间并请用户选择。
- 只有用户明确要求新建画布时，才在 `canvas_list` 之后调用 `canvas_create`。列表为空、目标不存在、选择失效或权限不足时，绝不能把新建作为默认回退。
- `canvas_select` 或 `canvas_create` 返回的 `selectionToken` 只属于本次选择。后续每次读取、修改、视口、上传、放置、估价和生成调用都必须显式传入它，不要向用户展示，也不要保存到文件或跨对话复用。
- 修改前先调用 `canvas_get_state` 读取当前结构，再用 `canvas_apply_ops` 原子提交节点、连线、Group、背景、生成配置、文本框样式或视频剪辑配置。只使用状态中真实存在的 ID；既有封包使用下方整包操作，不改变 Group 的折叠状态。
- 为新生成节点先创建稳定 UUID，在同一原子批次中先 `add_node`，再对同一 ID 执行 `configure_generation`。Prompt 必须写入 `configure_generation.config.prompt`；`content` 只属于 `resource + text` 的正文，绝不能用来代替生成 Prompt。配置本身不估价、不运行、不扣费。
- 只有纯资源文本节点可以使用 `configure_text_box`。`style` 可设置 `surface=card|transparent`、透明文本的 `writingMode=horizontal|vertical`、`fontSize=10..160` 和六位十六进制 `color`；`color=""` 表示恢复主题默认文字颜色。卡片文本不要传 `writingMode`。
- 用户要求调整打开画布时的位置或缩放时，使用 `canvas_set_viewport` 写入当前账号的个人视口。不要把视口伪装成节点移动，也不要表示它会同步给其他 Workspace 成员。
- `selectionToken` 失效时重新执行 `canvas_list` 和 `canvas_select`，不要自动创建画布。
- 如果任何工具返回“当前没有已连接画布”，不要回退到本地网页连接；回到远程 `canvas_list` 和 `canvas_select`。若这两个工具不可用，按“工具选择”中的连接排查方式停止并说明。
- 每个修改批次使用稳定 `idempotencyKey`，网络结果未知时保留原键和完全相同的参数重试。成功后用 `canvas_get_state` 核对目标节点、连线或组的实际变化；`canvas_apply_ops` 的视口投影在旧服务端可能返回零值，个人视口以重新读取的状态为准，不把零值写回。
- 多画布操作为每张画布分别保存选择凭证、读取基线和幂等请求，不能用一个全局“当前画布”覆盖它们；每次提交核对目标 `canvasId`。同一画布内有依赖的步骤顺序执行，前一步写后重读成功再构建下一步，不并发修改同一字段。

## 连线与封包

- 操作名和字段使用公开工具 Schema 的原始名称，JSON 操作类型 `connect_nodes` 不带 Markdown 转义反斜杠。`connect_nodes` 的 `fromNodeId/toNodeId` 必须来自本画布最新状态或本批次先前创建的节点；`id` 可省略由服务端稳定生成，`inputIndex` 只用于图片拼接槽位，普通连线省略。提交前按端点及拼接槽位核对现有连线；目标连线已存在时直接确认满足用户意图，不换键重复添加。
- 已有折叠 Group 是完整封包：使用 `move_group/copy_group/delete_group` 整体移动、复制或删除，使用 `update_group.patch.title/color` 改名或颜色；不读取、猜造或拆出隐藏成员。`delete_group` 会删除整包及其节点和子组，不等于 `ungroup`。普通未折叠组可以解组，子封包必须完整保留；远程工具不创建封包或切换折叠状态。
- 同图复制使用 `copy_group.id/position`；跨图复制先分别选择并读取来源与目标，调用时 `selectionToken` 指向目标，`sourceSelectionToken` 指向来源。重试复用原请求与幂等键。先改名、配置或移动再复制时拆成两个批次，前一批写后重读完成再复制，避免复制到服务端预先冻结的旧来源。
- 封包对外连接使用当前状态返回的公开 `ports` 和 `connect_group_ports`：每个端点二选一，传可见 `fromNodeId/toNodeId`，或传对应 `fromGroupId/fromPortId`、`toGroupId/toPortId`；方向分别为 output/input。没有返回公开端口时不能猜造，按当前权限可见的节点和工具契约操作；权限或结构变化后重新读取。整包操作仍受真实画布权限与模板策略约束。

## 媒体附件

- 用户要求把 Codex 可访问的本地图片、视频或音频附件放入画布时，先读取文件元数据并计算原始字节 SHA-256，再调用 `canvas_media_upload_prepare`。只传文件名、实际 MIME、字节数、摘要和可选尺寸/时长，绝不能把 Base64 或文件字节放进 MCP 请求。
- 按 prepare 返回的分片大小切分本地文件，通过 `canvas_media_upload_parts` 获取所需分片的短期 PUT 地址。把对应原始字节直接 PUT 到各地址，保存每个响应 ETag；不要修改、转码或压缩附件。
- 全部分片成功后调用 `canvas_media_upload_complete`，提交完整且唯一的 `partNumber`/`etag` 清单。完成结果不明确时先用 `canvas_media_upload_status` 查询，不能新建重复会话；不再需要的未完成会话用 `canvas_media_upload_abort` 取消。
- 完成后用 `canvas_media_place` 放置稳定 `mediaId`。省略 `nodeId` 时必须提供位置并新建媒体节点；替换时必须使用最新状态中的真实 `nodeId`，且附件类型必须和目标节点类型一致。类型不匹配时停止并说明，不要偷偷新建替代节点。
- prepare 和 place 的未知结果重试必须复用各自原来的 `idempotencyKey`。complete 没有独立幂等键：结果不明确时使用同一 `uploadId` 查询状态，确需重试时提交完全相同的分片清单。文件内容、目标节点或位置改变后生成新键。
- 不要导入任意 HTTP/HTTPS URL；相关 SSRF、重定向和 DNS 重绑定防护尚未完成。只有用户提供且 Codex 能安全读取的本地附件可以走当前上传流程。

## 生成配置与单节点生成

- 配置或生成前调用 `canvas_list_generation_models`，按生成类型读取公开候选和 `isDefault`。视频读取 `videoSchema` 参数选项与 `defaultValue`；图片读取 `qualityMode`、`defaultSize/defaultQuality` 和 `imageTiers`（各条目的名称即路线名）；音频读取 `audioSchema` 的声音、格式、语速和指令能力，其他逻辑模型读取 `supportedRoutes`；路线与参数必须属于同一真实可用组合，不能将不同档位的选项简单合并。使用返回的 selector 和 schema，不要猜测渠道 ID、物理模型名或视频参数。目录不代表所选计费账户一定有权使用，必须以 `canvas_quote_generation` 的权限和价格校验为准。
- 用户要求的视频参数不被所选模型支持时，不要因此停止：优先使用参数定义中的 `defaultValue`，明确允许 `auto` 时可使用 `auto`。图片尺寸或质量不受支持时使用目录返回的 `defaultSize/defaultQuality`，若目录返回 `auto`，它是交给服务端解析默认值的占位，不能宣称具体质量或分辨率；实际值以估价响应为准。所选模型不可用或没有兼容默认路由时，改用同类型目录中 `isDefault=true` 的模型并重复上述选择。必须在写配置或估价前明确告知用户“请求值 -> 实际值”和是否替换了模型；不要把无效值送到服务端，也不要在供应商边界静默降级。
- 生成前调用 `canvas_get_state`，确认目标是允许展示的文本、图片、视频或音频生成节点，并读取其真实 `nodeId`、当前 Prompt、模型、常用参数和稳定媒体引用。
- 修改现有生成配置时使用 `configure_generation`。只改 Prompt 等独立字段时保持其他有效配置；切换模型时按新模型默认值重新选择路线和下级参数，切换路线或上级参数时保留仍有效的下级值并修正失效值，将所需的合法配置在同一次操作提交。支持级联的新服务端允许仅切换 model，并原子补齐有效路线和默认参数；连接旧服务端时显式提交完整配置，避免残留旧路线和质量。无论哪种服务端，都应写后重读确认实际参数。目录信息不足以确定组合时先通过估价核实，不猜参数。`configure_generation.config.count` 仅图片可传，文本、视频和音频配置须省略；这与生成接口要求非图片 `count=1` 不同。显式空字符串可清空支持清空的文本字段。视频公共字段会同步 `videoParams` 中的同义项，公共字段与高级映射同时提交且冲突时以公共字段为准；`videoParams` 本身是完整映射。写入后重新调用 `canvas_get_state` 验证实际配置。后续 `canvas_quote_generation` 和 `canvas_generate` 都必须显式重传该最新状态中的完整 Prompt、模型、路由、常用参数和引用，不要依赖节点已有值自动补齐，也不要只传本次改动字段。
- 每次生成先创建一个稳定 UUID，并把同一个 `idempotencyKey` 与目标节点、个人或企业计费账户、模型和实际参数传给 `canvas_quote_generation`。优先逐项读取响应 `adjustments` 中的 `field/requested/actual`，并结合返回的实际图片 `size/quality` 或已补齐默认值的完整视频 `videoParams`；有调整时必须先明确告知“请求值 -> 实际值”，不能只展示价格。向用户清楚展示实际参数和价格或价格范围，得到明确确认后，把该 UUID 和返回的短期 `quoteToken` 原样传给 `canvas_generate`；估价、quoteToken、实际执行和节点配置写回均绑定回退后的实际参数。物理模型、缺少权威参数 Schema、没有兼容默认路线或回退后仍非法的配置才停止并说明；估价本身不执行生成或扣费，幂等键、参数变化、令牌过期或价格上涨时必须重新估价确认。
- `canvas_generate` 支持文本、图片、视频和音频单次生成并写回目标节点。图片 `count` 可按模型能力设置，文本、视频和音频必须为 `1`；视频的 duration/resolution/aspectRatio/声音/水印在公共字段与 `videoParams` 中必须一致。引用素材只传当前画布有权限的稳定 `mediaId`；视频或音频参考当前必须使用逻辑视频模型 selector，不要传 Base64、签名 URL、临时附件 ID 或供应商密钥。
- 代理站只使用 `canvas_list_generation_models` 返回的逻辑模型 selector。不要询问、显示或提交 `billingKey`，也不要改用物理渠道或平台直付语义；估价展示本站零售价，服务端在执行时自动完成用户零售钱包与代理批发钱包的双层结算。
- 普通画布和具有可见 Prompt 的模板节点按服务端权限远程生成，不能仅因“锁结构”一概拒绝。秘密 Prompt 节点、缺少新策略的旧受保护模板等仍可能在估价和扣费前被拒绝，此时说明需要使用网页既有运行流程；不要读取隐藏 Prompt 或用复制、改结构绕过。管理员也以实际服务端策略为准。
- 估价、AI 生成和视频合成运行/查询要求 OAuth `canvas:run`。scope 缺失时说明需要重新登录并授权；不要把它描述成不受限制的扣费授权，服务端仍会检查画布写权限、计费账户、模型权限、余额和并发，静态合成本身不扣费。
- Remote MCP 不开放客户端另建跨路线循环；只使用估价中确认的固定或智能路由结果，实际扣费不超过签名最高积分。同路线候选恢复由服务端已部署策略处理，非视频共用首次上游提交起的 120 秒窗口，首候选可恢复错误或明确渠道失败复试一次，之后按优先级各试一次；鉴权或模型不可用直接后移。已受理未终结、已存结果和产物下载/写回失败继续恢复原任务，视频仍单次提交。不能将服务端候选恢复实现为客户端换键重复生成。
- 生成结果不明确时复用同一 `idempotencyKey` 查询或重试完全相同的请求，避免重复生成和扣费。Prompt、模型、参数、引用、计费账户或目标节点变化后必须使用新键。

## 视频剪辑与静态素材合成

- 创建视频剪辑节点时，对稳定 UUID 执行 `add_node`，设置 `purpose=generation`、`nodeType=video`、`operation=video_composition`；默认会创建 1180×1024 的空剪辑配置。它是非 AI 合成工具，不使用 `configure_generation`。
- 先把已上传并具有稳定 `mediaId` 的图片、视频或音频素材节点通过 `connect_nodes` 直接连接到视频剪辑节点，再用 `configure_video_composition.composition` 配置时间线。节点片段的 `sourceNodeId` 必须引用这些直连素材节点；状态返回 `sourceType=node` 或 `workflow_result` 时原样保留，旧普通片段也可省略 `node`。已有 direct-media 片段必须原样保留其 `sourceType=media`、`sourceId` 和 `mediaId`，服务端会重新校验当前画布权限。断开连线或删除节点素材会自动移除对应节点片段。
- `composition.output` 支持 `16:9`、`9:16`、`1:1`、`4:3`、`3:4`，`720p` 或 `1080p`、六位十六进制背景色；V1 为 30fps，V2 支持 24/30/60fps，24/60 只有服务端已开放新版写入时才能配置，不能擅自开启开关。省略 fps 保留当前值。`tracks` 最多 4 条画面轨和 4 条音频轨，共 8 条；全部片段合计最多 100 个、素材最多 12 个、总时长最多 10 分钟。时间使用整数微秒；读取旧配置或切换 FPS 不改写原片段时间，仅新发生的移动、裁切和分割按 `round(round(us * fps / 1000000) * 1000000 / fps)` 吸附边界，时长用两个整数边界相减。V1 最短 33333µs，V2 最短 16666µs，本次编辑至少保留一个当前 FPS 帧区间；视觉片段可设置 `contain|cover` 和 0–1000 不透明度，音量为 0–2000，轨道或片段都可静音。
- 用户要求的视频剪辑输出比例、清晰度或帧率不在上述范围时，不要提交非法值：已有剪辑保留当前 output，新建剪辑使用默认 `16:9 / 1080p / 30fps`；24/60 被新版写入门禁拒绝时也保留原帧率，并在配置前明确告知“请求值 -> 实际值”。轨道、片段、素材和 10 分钟上限属于合成安全边界，不能通过静默删除或裁短用户内容来回退；超限时说明需要拆分时间线。
- `composition.output` 和 `composition.tracks` 各自都是整块替换。每次先读取最新 `canvas_get_state`，把用户修改合并进完整 output 或完整轨道列表后再提交；只增加或修改一个片段时也必须保留并重传其余轨道、片段和 direct-media 来源，不能只发变化项。把最新 `videoComposition.revision` 作为 `expectedRevision` 提交，不要自行传新 `revision`；服务端在 revision 一致时按本次幂等请求生成新 revision。冲突时重新读取并按用户原意重新合并，不能覆盖网页中的并发剪辑。
- 运行视频合成时为本次任务创建稳定 UUID，把它作为 `idempotencyKey` 传给 `canvas_run_video_composition`；首次提交按宿主提示让用户确认。它只冻结当前配置中已有稳定媒体的静态素材，不触发上游 AI 节点或 Group/DAG，不需要估价或 `quoteToken`，不会创建 AI 请求，也不会扣除个人、企业或代理批发积分。
- 保存运行返回的 `runId`，用同一 `selectionToken` 调用 `canvas_get_workflow_run` 查询状态、FFmpeg 阶段和进度，直到终态。响应包含 `runId/nodeId/status/errorMessage?/attempts/results/canvas?`；成功结果首次完成投影时，`canvas` 可返回同步后的画布状态。查询会把尚未投影的稳定成片幂等写回剪辑节点，因此运行和查询都要求当前画布写权限与 OAuth `canvas:run`。启动响应未知时复用原 `idempotencyKey`，查询时复用原 `runId`，不能新建重复合成任务。

## 延期边界

- 当前可以在普通画布和开放模板中执行单次 AI 生成并写回节点，也可以运行专用的静态素材视频合成；这不等价于网页画布的 AI 节点、选区或 Group/DAG 工作流运行。通用工作流必须等服务端权威 planner、同节点串行租约、冻结执行计划和持久结果投影完整下沉；不要在 Codex 或 MCP 中实现第二套简化调度器。
- 节点暂停/恢复、计费明细 UI 和任意 URL 导入当前延期。最终实际扣费以平台请求记录为准，不要把估价当成最终结算。
- 本地 Canvas Agent 只用于开发、私有部署和兼容场景。普通用户沿用已选定的远程 `infinite-canvas` 或 `nuv-site-*`，不要要求安装 Node.js/npm 或启动本机服务。

## 常见错误处理

- 缺少 `canvas_list` / `canvas_select` 时按“工具选择”核对当前连接与实际工具列表；“当前没有已连接画布”先执行远程列表和选择。不能把画布面板的本地桥接未连接状态当作 Remote MCP 状态，也不能据此要求重装。
- “授权请求无效”、未登录、授权失效或缺少 `canvas:run`：先在当前连接的 MCP 设置重新授权；插件方式也可从 NUV Studio 详情点击“授权/登录”；界面无响应时再运行 `codex mcp login <当前MCP名称> --scopes canvas:read,canvas:write,canvas:run`，然后从 `canvas_list` 开始。不要让用户粘贴 token。
- “画布选择已失效”“画布或媒体不存在”“没有所需权限”：重新列出并选择真实画布；不要猜 ID、切换账号或自动新建。
- 新服务端返回 `duplicate_connection` 时确认已有连线即可；`node_not_found/invalid_connection/invalid_input_slot/invalid_generation_config` 根据失败操作序号纠正对应输入；`generation_config_changed` 读取最新配置并按用户意图重新合并；`generation_config_unavailable` 稍后复用原键恢复。错误仍保持原子批次语义，不得因某一步失败补写前半批。
- “画布结构已变化”：先重新读取，核对本批是否已经生效、端点是否存在、连线是否重复、配置字段是否符合节点类型，以及封包/模板权限。旧服务端会把这些不同原因都映射为结构冲突，不能据此断言 token 过期或要求重装。已生效就确认结果；未知提交仅原键原参数恢复；确定需要修正参数且原批未生效后才用新键提交。仍失败时保留脱敏参数、画布 ID、时间和读回状态供排查，不无限换键重试或覆盖并发修改。
- 生成 Prompt 没有变化或仍为空：检查是否错误使用了 `update_node.content`；生成 Prompt 只能写入 `configure_generation.config.prompt`。重新读取状态确认后再估价。
- 图片或视频参数不受支持：视频使用参数定义的 `defaultValue` 或允许的 `auto`；图片使用目录 `defaultSize/defaultQuality`，`auto` 的实际默认值由估价响应确认。所选模型不可用或没有兼容默认路由时改用目录 `isDefault` 模型。先告知实际替代值再写入和估价，不要直接终止，也不要把非法值继续提交。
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
