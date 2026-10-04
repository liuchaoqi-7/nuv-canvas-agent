# NUV Studio Codex Plugin

NUV Studio 插件通过统一远程 OAuth MCP 把 Codex 与 NUV Canvas 云画布连接起来。主站和代理站用户都只需安装同一个插件，不需要安装 Node.js、下载 npm 包、启动本机服务或填写连接地址。

插件在 Codex 中显示为 **NUV Studio**。安装标识继续使用 `nuv-canvas@nuv-canvas-agent`，以兼容已有安装和升级命令。

画布 V13 支持通过 `update_node.patch.metadata` 编辑六种 `accent` 色标与最长 128 字符的稳定 `stackId`，传 `null` 清除对应字段，继续遵守画布和模板权限。3D 片场与拍摄来源仅作只读投影，当前 MCP 不创建或修改 3D 数据；生成结果的样片/正片标记由服务端继承。具体 Schema、错误和操作边界见 [画布技能](skills/canvas/SKILL.md)。

## 0.4.4（2026-10-04）

本版同步当前插件源码与教程，不代表新后端已在生产部署或新能力已开放。安装后的默认连接仍是生产 `https://nuvhub.vip/mcp`；个人／团队生成历史七工具与 P0／P1 能力须在测试站核对 App、Collab 版本、服务器开关／服务配置、实际公开 Schema 和权限后验收，生产开放范围以最终部署与验证记录为准。更新插件不会部署后端、开启开关或迁移旧画布；未提供的工具不猜接口、不以重新生成代替读取，也不要求重装或扩大权限。

### 连接器教学

新版站点从画布右上角 **连接 Agent** 进入，沿面板生成的当前站点 URL、同源 OAuth resource 和独立 `nuv-site-*` 名称操作，不覆盖插件内置 `infinite-canvas` 或跨站回退。Codex、Claude、Cursor 使用连接器提供的预填入口，ChatGPT 按面板教学手动配置；静态 public client 的 Client Secret 留空，客户端与精确回调以[画布技能](skills/canvas/SKILL.md#连接器与授权)为准。打开客户端不证明已经安装或授权，真实 OAuth 与客户端版本／套餐仍需测试站验收；不要向对话粘贴 token、密码或浏览器会话。

### 个人／团队生成历史七工具

| 工具 | 用途 |
| --- | --- |
| `canvas_list_generations` | 分页查询仍保留的权威生成历史 |
| `canvas_get_generation` | 按真实 resultId 读取完整正文与元数据 |
| `canvas_preview_generation` | 取得浏览用临时预览，不作为原件或持久身份 |
| `canvas_download_generation` | 取得原始媒体下载信息，不代表已下载到本机 |
| `canvas_insert_generation` | 向已选择且可写的目标画布插入，成功后重读 |
| `canvas_save_generation` | 按明确收藏要求保存到来源空间的素材库 |
| `canvas_delete_generation` | 按明确删除要求及 canDelete 删除独立历史 |

来源范围是 `personal|team`，团队使用真实 workspaceId 和当前成员权限；个人仅本人，计费账户不决定归属。预览／下载 URL 只在运行时使用，过期重新获取，不写入画布或日志。独立历史、节点近期结果与已收藏副本是不同范围，旧删除、dismissed 或已物理清理的产物不会恢复；插入／收藏不是生成或删除授权。详细字段、幂等恢复与删除边界见[画布技能](skills/canvas/SKILL.md#独立生成历史)。

### P0／P1 与兼容边界

- **P0**：[创作预检与服务端助手](skills/canvas/references/creative-planning.md)说明只读诊断、Skill 发现、生成预检、按约束筛选视频模型，以及带显式文本预算和逐项审批的助手委派。诊断不是健康验收，预检不是报价或生成授权，候选不是质量排名，Skill 正文不授权执行；媒体费用需另行确认。
- **P1**：[创作剧本](skills/canvas/references/creative-script.md)说明 Canvas V17／ZIP15 的独立手工镜头与资产编辑、确定性结构检查，新格式写入默认关闭。旧 snapshot、Yjs、拉片与已受理任务按原兼容边界保留；结构检查不是 AI 视觉连续性验收，不承诺自动分支、整片生成或剪辑。
- 安装标识、marketplace、生产 MCP URL、OAuth client／scopes 不变；高级本地兼容包仍为 `nuv-canvas-agent@0.1.4`。原请求未知时保留原键和参数，封包隐藏结构、跨站／跨空间权限与私有助手会话继续保护；归档仅用 ZIP，不恢复 LXF 入口。

## 安装和登录

先在终端添加一次公开 marketplace：

```bash
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
```

然后回到 Codex 插件页，找到 **NUV Studio** 并点击下载或安装。安装后通常会自动跳转到 NUV 网页授权；在账号选择页选中当前要使用的主站或代理站账号，再点击“允许访问”。也可以在插件详情点击“授权/登录”，或到 **设置 → 插件 → MCP 服务器 → infinite-canvas** 手动授权。估价、AI 生成和视频合成运行/查询需要 `canvas:run`；AI 生成可能按确认的估价扣除积分，静态视频合成不扣积分。

授权后建议新建 Codex 对话验证工具；仍缺少时再重开 Codex。插件页无法完成安装时，才使用命令行兜底：

```bash
codex plugin add nuv-canvas@nuv-canvas-agent
```

授权未完成、已失效或旧授权缺少 `canvas:run` 时，先从插件详情或 MCP 服务器设置重新授权；界面没有响应时再运行：

```bash
codex mcp login infinite-canvas --scopes canvas:read,canvas:write,canvas:run
```

插件内置的 `infinite-canvas` 连接统一入口 `https://nuvhub.vip/mcp`，OAuth public client 为 `nuv-codex-public`，凭据由 Codex 管理。网页授权会列出这个浏览器已经验证的主站和代理站账号；每次授权只绑定本次选中的一个站点账号，令牌不能在运行时切换 tenant。普通流程不需要向对话提供账号密码、浏览器会话或任何连接密钥。

### 选择主站或代理站账号

同一个浏览器可以同时保留不同站点的登录状态。支持账号发现的新版服务端会在代理站登录或注册成功后，通过顶层跳转登记这个浏览器的账号，再返回原站页面；账号选择页也会逐站检查已开放的代理域名及别名，未登录站点直接跳过，不弹登录框。同一个邮箱在不同站点仍是两个独立账号，不会自动合并。该服务端更新目前列入待测试，插件的统一 MCP 地址无需改变。

未完成自动检测时可重试或跳过，继续授权已有有效账号；站点网络页面无法打开时，使用浏览器后退返回账号选择页。手动输入域名和失效账号的“重新登录”入口收在“高级选项”，旧服务端仍使用原来的域名输入入口。手动验证未登录的站点时仍需先登录，完成后自动回到原授权事务。

切换站点或账号时，从插件详情或 MCP 设置重新授权并重新选择，然后新建 Codex 对话。旧 OAuth grant 和已经打开的对话不会自动切换账号。

退出网页登录、改密或原会话到期会使对应候选账号失效；已签发的 MCP 授权仍按自身到期与撤销状态生效，不因退出网页自动撤销。账号禁用和站点业务关闭继续在 MCP 请求时校验。

支持新版连接器的站点在画布右上角 **连接 Agent** 打开教学并复制完整配置命令；旧站点仍沿用右下角 **Agent → 本机 → 连接**。主站命令连接统一入口，网页授权时可选择已验证的主站或代理站账号；代理站命令只固定授权当前代理站。下面是代理站的等价命令示例：

```bash
codex mcp add nuv-site-your-agent-example-com --url https://your-agent.example.com/mcp --oauth-client-id nuv-codex-public --oauth-resource https://your-agent.example.com/mcp
codex mcp login nuv-site-your-agent-example-com --scopes canvas:read,canvas:write,canvas:run
```

两行命令按顺序分别执行，第一行成功后再执行第二行；示例域名替换为真实代理域名，优先复制画布面板命令。添加时如已完成授权，第二行用于确认或补齐授权。直连不要求额外安装 marketplace 插件，连接教程中“本地 Agent 未连接”仅指高级桥接，不代表远程 MCP 断开。

代理站直连的 URL、OAuth resource 和授权页必须使用同一个站点域名，并使用独立 MCP 名称。使用代理站直连 MCP 时，先在设置中确认目标 MCP；不需要同时操作其他站点时可暂时停用其他 NUV 连接。主站手动命令与插件内置 `infinite-canvas` 都连接统一入口，日常任选其一；保留多站点连接时，每次指令明确 MCP 名称、站点与画布。

代理用户不需要查看或填写 Billing Key，也不能改用物理渠道或模型名。插件使用本站公开的逻辑模型估价，显示代理零售价；确认后由服务端同时按零售价结算用户钱包、按批发价结算代理批发钱包。文本、图片、视频和音频单节点生成均适用，静态视频合成仍不扣积分。

## 选择已有画布

插件的 `infinite-canvas` 和手动添加的 `nuv-site-*` 任选一种，已有连接成功就沿用。多个站点同时连接时，指明本次 MCP 名称和站点域名；返回 `webUrl` 后核对目标，不自动跨站回退：

```text
使用已授权的 <MCP名称>，选择 <站点域名> 的画布 <canvas-id>，读取并核对结构，不新建画布
```


直接在 Codex 中说：

```text
列出我的 NUV Canvas 画布
选择“产品方案”画布
读取这张画布并总结节点结构
把标题节点向右移动 120 像素
```

插件先调用 `canvas_list`，再用真实画布 ID 调用 `canvas_select`。选择结果中的 `selectionToken` 只在当前对话的后续工具调用间传递，读取、修改、视口、上传、放置、估价和生成工具都会显式携带它，不需要用户查看或复制。

名称重复时 Codex 会列出必要的空间和更新时间供用户选择。新对话、主动切换画布或选择失效后会重新列出并选择，不能沿用其他对话的选择。

## 明确创建画布

只有明确提出新建时才会调用 `canvas_create`：

```text
新建一张名为“秋季发布会”的个人画布
```

插件仍会先读取可访问画布，再执行明确的新建请求。列表为空、名称不存在、权限不足或选择过期都不会触发自动创建。

## 关闭网页后也能操作

新服务端把编辑和运行直接交给云端权威文档与原有工作流协调器，不依赖浏览器保持在线。除节点、连线、分组和配置外，还提供文本正文编辑、指定结果删除、自动布局、云端撤销/重做、模板保存与插入、实时分享、评论，以及原图裁切/切分/放大和明确时间的视频截帧。

普通用户继续拥有整封包的正常操作权限；只有创建封包、展开及访问受保护内部仍按管理员/模板权限判断。协议字段错误应修正工具调用，不能通过提高账号权限解决，也不该让 Agent 删除重建用户节点来绕过。

工作流使用 `canvas_quote_workflow` → 确认冻结计划费用 → `canvas_run_workflow`，查询复用原 `runId`；暂停、恢复与停止使用 `canvas_control_workflow_run`。新版写入需要服务器先完成兼容升级并启用，开关关闭不影响已受理任务查询和恢复。秘密提示词保留在服务端。

单次生成入口对秘密 Prompt 或旧受保护模板的拒绝，不代表可信工作流也被禁止。真实运行权限允许时，公开节点或整封包可按上述工作流估价与运行，无需打开网页；秘密 Prompt 只由服务端读取。工具缺失或开关关闭时说明入口尚未开放，不通过复制、改结构或提升权限绕过。

云端撤销使用 `undo_edit` 指定本账号原编辑请求的幂等键，默认保留 30 天；重做是撤销前一次撤销。若目标字段已经被之后的操作修改，会明确拒绝覆盖。撤销不重新生成、不重做媒体处理，也不删除原始文件。

`canvas_derive_image` 沿用网页原图处理：裁切默认替换当前显示并保留旧图；放大创建相连图片生成节点；切分可以创建新节点或按明确映射分配给真实下游图片节点。`canvas_capture_video_frame` 使用明确毫秒时间创建独立图片素材节点，不读取网页播放头。整批源/目标发生变化会拒绝落图，避免覆盖用户后来的编辑。

图片 AI 抠图结果可显式单节点估价和重做；整组、选区及下游批量运行跳过其重新生成，仍允许引用已有结果。网页“智能抠图”先选择免费或 AI 模式，免费模式由网页本地执行，Remote MCP 不会自动改成付费处理。

模板保存返回草稿；版本列表、当前版本编辑、新版本创建、保存和发布都有独立工具，公开发布仍需明确意图并沿用既有审核与媒体就绪流程。模板插入与从模板新建画布是两个独立操作。分享链接读取最新已确认云端文档，撤销后旧请求重放不会恢复分享。评论使用真实当前身份，编辑、删除及发送遵循已有权限和用户明确意图。

素材库通过 `canvas_list_assets/save_assets/update_asset/delete_assets/insert_asset` 与网页共用，支持真实 `scope=personal|team`（团队必传 `workspaceId`）。保存节点或整封包当前显示的文本、图片、视频和音频；封包仅保存生成产出，隐藏资源输入及内部标题不导出。列表返回真实文件夹，`canvas_create_asset_folder` 可新建目录，保存的 `folderId` 与素材原子落盘。媒体使用所选空间稳定云副本，音频采用素材 snapshot V3 并插入为画布 V14 resource；旧 URL 项明确标记是否可远程插入，不把临时地址当永久素材。新版云媒体写入需服务端开启，已有 V2/V3 读取与恢复保持兼容；团队 viewer 只读，插入另行检查目标画布写权限。

以上能力以当前连接实际公开工具和服务端开关为准；远端不会读取浏览器本地 Blob、操作系统剪贴板或播放头，也不开放未实现的蒙版生成与任意 URL 导入。

画布项目改名使用 `canvas_rename`，传最近读取的完整旧标题与新标题，保护并发改名；它不属于节点标题，也不进入文档撤销。ZIP 完整归档通过短期签名地址直接上传/下载，不需要网页在线；导入创建新画布，不覆盖当前画布。完整流程见画布技能。

## 当前远程能力

- 列出个人和 Workspace 画布。
- 选择已有画布或按明确请求创建画布。
- 读取允许远程展示的节点、连线、Group 与封包公开端口、常用生成配置、稳定媒体引用、近期结果和个人视口。
- 列出当前站点公开的模型候选 selector、图片档位与视频参数 schema；所选计费账户是否可用最终由估价校验。
- 原子创建、更新、移动、删除节点，添加或单条/批量删除连线，管理普通 Group 和完整封包（整体移动、同图/跨图复制、改名、颜色和删除），切换画布背景，并配置生成 Prompt、模型、线路与常用参数。
- 创建和设置卡片或透明文本框，包括横排/竖排、字号和文字颜色。
- 设置当前账号的个人视口，不影响其他 Workspace 成员。
- 把 Codex 中的图片、视频和音频附件分片直传对象存储，放置为媒体节点，或替换同类型节点的媒体。
- 先估算个人/企业计费账户的积分，再执行文本、图片、视频或音频单次生成并把稳定结果写回目标节点。
- 使用模型与路由、图片尺寸/质量/数量、视频时长/清晰度/声音/水印、音频音色/格式/语速/朗读指令等常用参数；实际可用项以模型能力为准。
- 创建视频剪辑节点，把直连的稳定图片、视频和音频素材编排为最长 10 分钟的多轨时间线，并执行不计费的静态 MP4 合成。

附件上传不会把 Base64 或文件字节塞进 MCP。插件先建立与所选画布绑定的上传会话，再让 Codex 把分片直接 PUT 到短期地址，最后以 ETag 完成校验并取得稳定 `mediaId`。新建媒体节点需要位置；替换必须引用当前状态中的真实节点 ID 且媒体类型相同。生成 Prompt 使用 `configure_generation`，不能用文本正文 `content` 代替；视频配置会双向同步 `seconds↔duration`、`videoQuality↔resolution`、`size↔aspectRatio`、声音和水印的公共/高级字段，同时提交冲突值时公共字段优先。切换模型时使用新模型默认路线和参数，切换路线时保留仍有效的参数并修正失效项，在一次配置中提交完整合法组合；不要只改模型而留下旧路线和旧质量。`configure_generation` 的 `count` 仅图片可传，其他节点配置省略（生成接口的非图片 `count` 仍为 1）。配置后重新读取状态，估价与生成显式重传完整实际配置；这两个执行接口仍会拒绝调用方直接提交的冲突值。生成前会先创建稳定 UUID，用它估价并让用户确认，再把同一 `idempotencyKey` 和短期签名 `quoteToken` 交给生成工具；幂等键或参数变化、令牌过期、当前最高价格超过已确认上限时会要求重新估价。不开放客户端自行跨路线循环，实际扣费不能超过签名上限。同一路线候选恢复由服务端已部署策略处理，不等于 Codex 再发起一次生成；视频仍单次提交。AI 生成和视频合成运行/查询都需要 OAuth `canvas:run`。

图片或视频参数不被所选模型支持时，插件不会只因该参数停止任务。视频优先采用参数定义的 `defaultValue` 或允许的 `auto`；图片采用模型目录返回的 `defaultSize/defaultQuality`，若返回 `auto`，实际默认值由估价响应解析确认，不能据此假定质量或分辨率。当前模型不可用或没有兼容默认路由时改用同类型目录中 `isDefault` 模型，并在写配置和估价前明确告知“请求值 → 实际值”。估价响应的 `adjustments` 会逐项返回请求值与实际值，同时返回实际图片 `size/quality` 和补齐省略默认值后的完整视频 `videoParams`；Codex 必须在确认价格前展示这些调整。逻辑模型在估价端也会执行同一默认回退，物理模型、缺少权威参数 Schema、没有兼容默认路线或回退后仍非法的配置才会明确失败。

视频剪辑节点使用 `operation=video_composition`。图片、视频和音频素材通常先上传为具有稳定 `mediaId` 的节点并直接连接到剪辑节点；状态返回的节点片段保留 `sourceType=node|workflow_result` 和 `sourceNodeId`，已有 direct-media 片段则按 `sourceType=media/sourceId/mediaId` 原样保留。`output` 与 `tracks` 分别整块替换，因此修改前要读取最新状态，把变化合并进完整块后重传，并携带刚读取到的 `expectedRevision`；服务端只在 revision 未变化时写入，不能静默覆盖网页并发剪辑。输出支持五种比例、720p/1080p；V1 为 30fps，V2 支持 24/30/60fps，24/60 需要服务端已开放新版写入，省略 fps 保留当前值。读取旧配置或切换帧率不会重写旧片段时间，新增编辑使用整数微秒帧边界；不支持的输出请求会保留已有配置，新建时使用 `16:9 / 1080p / 30fps` 并告知用户。最多 4 条画面轨和 4 条音频轨，共 8 条；最多 100 个片段、12 份素材和 10 分钟，超限内容需要拆分，不能静默裁短。`canvas_run_video_composition` 使用稳定 UUID 幂等启动 FFmpeg 静态素材合成；保存返回的 `runId`，再用 `canvas_get_workflow_run` 轮询到终态。响应返回 `runId/nodeId/status`、可选错误、attempts、results 和可选 `canvas`；成功结果首次完成投影时 `canvas` 可带回同步后的画布。两者都要求画布写权限和 `canvas:run`，但不触发 AI 节点、不需要估价或 `quoteToken`，也不扣除任何积分。合成期间把节点所在 Group 折叠或嵌套不会丢弃成片，时间线 revision 变化时迟到结果只进入历史。

新版服务端增加无需网页在线的节点、选区、Group 和下游工作流估价、运行、暂停、恢复与停止，继续使用原服务端持久协调器、计费与同节点串行机制；新工作流写入须按兼容发布流程开启。秘密 Prompt 留在服务端，封包按整体执行，不向 Agent 暴露内部。专用静态视频合成保持原入口。任意外部 URL 导入仍不开放，不建立另一套浏览器调度或跨路线生成重试。

## 编辑能力与操作名

用户直接描述目标即可，例如“只断开这两个输入，保留节点和其他连接”“复制整个封包到另一张画布”“调整节点尺寸、Prompt 和模型路线”。Agent 应先读取当前状态，再按公开操作提交，成功后重读确认；无需把账号升级成管理员。

| 调整内容 | 使用的 Remote MCP 操作 |
| --- | --- |
| 新建、改名、移动、尺寸、资源文本正文、删除节点 | `add_node`、`update_node`、`delete_nodes`；普通组成员删除须先解组 |
| 连线与单条/批量断线 | `connect_nodes`、`disconnect_connections`，断线传真实连接 `ids` |
| 普通分组、组名称/颜色/成员、整组移动/复制/删除、解组 | `create_group`、`update_group`、`move_group`、`copy_group`、`delete_group`、`ungroup` |
| 单节点/框选复制、保留子组打外组 | `copy_selection`、`group_selection`；选择真实 `nodeIds/groupIds` |
| 封包对外连接 | `connect_group_ports`；用当前状态公开端口 |
| 生成 Prompt、模型、路线和参数 | `configure_generation` |
| 资源文本框样式、图片拼接、视频时间线 | `configure_text_box`、`configure_image_grid`、`configure_video_composition` |
| 背景、个人视口 | `set_background`；独立工具 `canvas_set_viewport` |
| 上传附件、放置或替换稳定媒体 | `canvas_media_upload_*`；独立工具 `canvas_media_place` |

只读 `canvas_get_editing_capabilities` 不传选择令牌；省略 `operation` 列出操作名称、工具名和用途，传例如 `operation="disconnect_connections"` 则返回对应真实 Schema。简单单项也可直接使用 `canvas_<操作名>`；有依赖的多步编辑通过 `canvas_apply_ops` 原子执行，每批 1–100 项操作；详细字段和示例见 [画布操作技能](skills/canvas/SKILL.md#编辑操作速查)，实际连接返回的工具 Schema 为准。删除一条线的操作项是：

```json
{ "type": "disconnect_connections", "ids": ["最新状态返回的连接ID"] }
```

批次外层携带目标画布 `selectionToken` 和本批稳定 UUID `idempotencyKey`。独立工具 `canvas_disconnect_connections` 则直接传这两个字段及 `ids`，不传 `type`；它与批次共用服务端编辑契约。断线和重新连接可放在同一批，任一步无效则全部回滚。Remote MCP 规范名是 `delete_nodes/disconnect_connections`；旧本地桥接的 `delete_node/delete_connections` 不应混用，不能从旧教程猜名。

断线失败不能自动升级为删节点重建、清空全图重连或仅修改 Prompt 来忽略旧输入。未知结果保留原请求恢复，不换键反复试错。用户真实画布权限、模板策略和封包内部保护继续生效；协议字段错误或尚未开放的运行功能不靠“提升权限”解决。模板保存、插入、分享和工作流工具使用各自公开入口；新版写入开关与真实权限不能通过提高 OAuth scope 绕过。能力发现与独立工具需对应服务端已更新；未更新的服务端仍可使用其公开 `canvas_apply_ops` Schema 中的操作。


### 历史结果、模板目录与原文件

- `select_node_result` 使用 `id/resultId` 选择节点已有结果；先从最新状态读取真实结果 ID，提交后重读 `selectedResultId` 和当前正文/媒体，不运行生成。
- `clear_result_history` 使用 `nodeIds`（节点或选区）、`groupId`（完整组）或 `canvas=true`（全画布）三选一；按用户明确的清理范围执行，保留当前显示结果与运行状态。未知回执保持原工具、原键和原参数恢复，只确认原清理，不再次删除后来新增的历史。
- `canvas_list_templates` 列出可用模板摘要，`scope=system/personal/workspace`，团队目录同时传真实 `workspaceId`；`canvas_get_template_taxonomy` 读取分类与标签。不从这些摘要提取封包内部。
- 用户明确要求从模板新建画布时调用 `canvas_create_from_template`，传真实 `templateId`、`scope=personal/team` 和稳定 UUID `idempotencyKey`；团队画布还需 `workspaceId`。保存返回的选择凭证并用 `canvas_get_state` 确认。这是新建画布，不能代替向当前画布插入模板；未知结果保留原参数和原键恢复，不创建第二张。
- `canvas_download_original` 传当前画布 `selectionToken/mediaId`，返回原文件 attachment 临时下载地址及元数据。地址不是持久素材身份，过期后重新获取；返回地址不代表已保存到用户电脑，也不代表已加入“我的素材”。

## 写入确认与兼容处理

完整视频分镜可使用服务端公开的 `canvas_quote_storyboard_analysis` 和 `canvas_parse_video_storyboard`：选择多图理解模型与路线，确认整次积分上限后，由同一任务自动完成镜头检测、首帧提取和图片/动态提示词分析，关闭网页仍可继续。最终结果通过 `canvas_get_storyboard` 和 `canvas_get_state` 核对；声音当前不分析。旧 `canvas_create_storyboard` 仍只做免费检测，不接受付费分析授权。详细参数与恢复方式见[视频分镜与复刻](skills/canvas/SKILL.md#视频分镜与复刻)，以当前连接实际发现的工具为准。

- 操作名和字段使用公开工具 Schema 的原始名称，JSON 的 `connect_nodes` 不含 Markdown 转义反斜杠。连线前读取当前节点和连线，目标连接已存在时不重复添加。普通连线只需真实的来源、目标节点 ID；`inputIndex` 仅用于图片拼接格子，连线 ID 可由服务端稳定生成。
- 每批操作使用稳定幂等键；结果未知时用原键和完全相同的参数恢复，成功后重新读取确认。旧服务端的“画布结构已变化”也可能表示重复连线、节点不存在或字段不适用于该类型，不能仅凭提示认定插件版本过期。先核对实际落盘结果，再决定是否修正参数。
- 单节点或选区复制使用 `copy_selection`，只复制内部连线并保留完整选中组、封包、媒体与结果；`group_selection` 可把完整子组与节点打成新的普通外组，不先拆组。复制均读取已确认的源文档并准备不可变副本；先修改再复制时分批确认。
- 多画布分别维护选择凭证与读取基线，同图有依赖的操作顺序提交。跨图 `copy_group` 的主选择凭证属于目标，`sourceSelectionToken` 属于来源；先修改来源再复制时分两批，确认修改后再复制。
- 普通组成员删除复用网页前置条件，未解组会返回 `group_ungroup_required`。用户已明确要解组并删除时，用 `ungroup` → `delete_nodes` 原子批次；否则先说明所需组结构变化，不自动解组或改成员列表绕过。整组删除使用 `delete_group`。嵌套普通组解组后，成员仍可能归属父组；提交前核对父链，解组后重读确认，不得自动逐层解组。
- 封包保持完整，连接使用状态返回的公开 ports；不猜隐藏节点或端口。普通外层组解组保留子封包，`delete_group` 则删除整包及成员。普通用户不创建或展开封包；平台管理员可按明确意图使用 `set_group_collapsed` 切换折叠状态，实际权限以服务端为准。
- `canvas_apply_ops` 在旧服务端可能返回错误的零视口，以 `canvas_get_state` 重新读取的个人视口为准，不把响应零值写回。
- 旧服务端的静态合成存在任务成功、回执却报“远程画布请求格式错误”的缺陷。保留原幂等键和 runId 查询、读取节点结果，不换键重做；持续报错需要服务端修复。插件兼容说明能减少误操作，不能代替该服务端修复。

## 更新插件

连接已正常但连线或写入失败时，先核对实际落盘、参数和服务端错误；不默认重装插件。当前站点直连不依赖 marketplace 更新。

确需更新时先核对来源和安装状态：

```bash
codex plugin marketplace list --json
codex plugin list
```

只有 Git 来源支持升级：

```bash
codex plugin marketplace upgrade nuv-canvas-agent
```

成功后在插件页检查更新；确认仍使用旧内容且需要重新安装时，才顺序执行以下命令，前一步成功再继续：

```bash
codex plugin remove nuv-canvas@nuv-canvas-agent
codex plugin add nuv-canvas@nuv-canvas-agent
```

出现“不是已配置的 Git marketplace”说明来源可能是本地路径或旧快照，重复 remove/add 插件仍会使用旧来源。确认要将该 NUV 来源改为 Git 后，先卸载这份插件，再移除存在的同名来源并重新添加；没有该来源时跳过移除，其他 marketplace 保持不动。如果该来源还有其他已安装插件，或命令提示依赖冲突，先停止核对，不批量卸载其他插件：

```bash
codex plugin remove nuv-canvas@nuv-canvas-agent
codex plugin marketplace remove nuv-canvas-agent
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

不要默认删除已有 MCP 或 OAuth 配置。安装后新建对话验证 `canvas_list` / `canvas_select`，仍未加载再完全退出 Codex 并重新打开。

命令按本机 Codex CLI 0.153.4 的 `--help` 核对；旧版不识别 `plugin` 或 OAuth 参数时需先更新 Codex。各命令独立一行，不依赖 bash/zsh 的续行语法。

## 常见问题

- 没有 `canvas_list` / `canvas_select`：插件方式检查安装、启用和插件详情的 MCP；直连方式检查对应 `nuv-site-*` 配置与授权，不要求额外装插件。新建对话验收，仍缺工具再重开 Codex。“当前没有已连接画布”应先通过远程列表和选择工具建立选择，不回退本机桥接。
- 授权请求无效、授权过期或缺少 `canvas:run`：先从插件详情或“设置 → 插件 → MCP 服务器 → infinite-canvas”重新授权；界面无响应时再运行 `codex mcp login infinite-canvas`。不要手工编辑授权链接或粘贴 token。
- 授权后看到的不是目标站点画布：从插件详情或 MCP 设置重新授权，在账号选择页选中正确的主站或代理站账号，再新建对话。若使用固定站点的直连 MCP，确认 URL 与 `--oauth-resource` 都是同一个目标域名，并只启用该 MCP。
- 代理站估价提示模型或价格不可用：使用 `canvas_list_generation_models` 返回的本站逻辑模型 selector，不要填写物理渠道、模型名或 Billing Key；仍不可用时由代理运营人员检查该逻辑模型是否上架且零售/批发价是否完整。
- 画布选择失效或无权限：重新列出、选择并读取最新状态；不要自动新建同名画布。结构已变化则先按上方“写入确认与兼容处理”核对参数和落盘结果，不反复重装或覆盖整份快照。
- 幂等键冲突：同一键只能重试完全相同的请求；文件、节点、Prompt、模型、参数或计费账户变化后使用新 UUID。
- 上传或生成结果未知：查询原 `uploadId`，或用原 `idempotencyKey` 恢复同一请求；不要换键重复上传、生成或扣费。
- 生成节点 Prompt 没有更新：不要用 `content` 代替 Prompt；使用 `configure_generation.config.prompt` 写入，再读取最新状态。
- 图片或视频参数不支持：视频采用 `defaultValue` 或允许的 `auto`；图片采用目录返回的 `defaultSize/defaultQuality`，`auto` 由估价返回实际默认值。没有兼容默认路由时改用目录默认模型，并先说明替代后的实际配置再估价。
- 视频剪辑无法配置或合成：确认普通素材节点已有稳定 `mediaId` 且已直接连接，已有 direct-media 的 `sourceId/mediaId` 未丢失，轨道类型与素材类型一致，并检查最多 4 条画面轨 + 4 条音频轨（共 8 条）、100 片段、12 素材和 10 分钟上限；修改单项前读取最新状态，携带 `expectedRevision` 并重传合并后的完整 `output` 或 `tracks`，合成不需要 AI 估价或积分。
- 视频合成响应未知：用原 `idempotencyKey` 重试启动，或用返回的原 `runId` 调用 `canvas_get_workflow_run` 查询；查询会同步尚未写回的稳定结果，不要创建第二个合成任务。
- 普通用户不需要 npm。本地 `nuv-canvas-agent@0.1.4` 仅用于开发、私有部署和兼容模式。

## 连接故障排查

- 先区分缺少工具、OAuth 失败和有工具但读写失败。读写失败按“写入确认与兼容处理”核对，不把通用错误当成插件版本过期。
- `codex mcp get <名称>` 用于检查手动注册的 MCP；查不到插件内置项不等于插件失效，要结合插件详情和对话实际工具列表。只有确认 `infinite-canvas` 是旧 `npx/stdio` 手动配置、用户已改用远程插件时，才清理这一条同名旧配置，正常远程配置保持不动。
- 授权无效时先在当前 MCP 设置重新授权，命令行可用 `codex mcp login <名称> --scopes canvas:read,canvas:write,canvas:run`。直连使用真实 `nuv-site-*` 名称，不能误登插件连接；服务端拒绝冲突 resource 时需核对 URL 和授权资源，不手工编辑授权链接或粘贴 token。
- 多画布/多进程各自维护选择和幂等身份；同图有依赖步骤顺序确认。服务端修复未部署前，更新插件说明不能根治连线或回执故障。
- 非视频同路线候选恢复共用首次上游提交起的 120 秒窗口：首候选遇可恢复错误或明确渠道失败复试一次，后续按优先级各试一次；鉴权或模型不可用直接后移。已受理未终结或已存结果继续恢复原任务，视频仍单次提交。Codex 不另建候选循环，实际情况查看服务端请求记录。
- 普通远程模式不需要安装或更新 npm。只有显式配置 `infinite-canvas-local` 时才使用下面的本地 Agent。

## 本地高级模式

开发 Canvas Agent、使用私有部署或需要保留本机网页桥接时，可以继续使用独立的 `nuv-canvas-agent@0.1.4`。它不再是默认插件依赖，并使用不同的 MCP 名称，避免与远程工具混淆：

```bash
codex mcp add infinite-canvas-local -- npx -y nuv-canvas-agent@0.1.4 mcp
```

本地 Agent 的启动、诊断、修复和连接安全说明见 npm 包 README。只有用户明确要求本机模式时才应使用 `infinite-canvas-local`；默认使用已选定的远程 `infinite-canvas` 或 `nuv-site-*`。

## 媒体增强

模型目录的 `purpose` 区分普通生成、图片超分与视频增强；沿用现有创建、配置、估价、执行和重读工具，无需打开网页。新版图片 HD 增强采用 `2X/4X/6X/8X`，目录线路显式声明 `upscaleSpecVersion=1`，按原图宽高分别乘倍率；旧 `1K/2K/4K` 继续按长边处理。管理员可显式开启 `outputPricing.schemaVersion=1` 的输出长边区间价；公开目录只给出 `outputPricingVersion=1` 和尺寸上限，服务端用可信 Original 解析实际输出，报价回执的 `imageOutput.billingMaxEdge` 才是计费档位。新视频逐帧规则为 `version=2/unit=frame/scale=1000000`，从 Original probe 帧率和帧数，SKU10 以清晰度、fps 和插值权重区分；旧 v7/v8 按秒规则与已受理请求保留。网页工具栏只提供一个 HD 增强新建入口，旧插帧节点仍可读取。免费通用模式使用 `local:image-upscale-v1`，需要在网页执行；远程工作流可读取其已有图片作为下游输入，不能替换为付费模型运行。具体参数与兼容边界见 `skills/canvas/SKILL.md`；本轮代码尚未测试或部署，实际能力以当前连接的目录和报价为准。
