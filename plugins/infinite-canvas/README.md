# NUV Studio Codex Plugin

NUV Studio 插件通过远程 OAuth MCP 把 Codex 与 NUV Canvas 云画布连接起来。从目标画布复制提示词并发送给 Codex，由 Agent 帮助安装、连接和发起授权；用户只需确认安装与 NUV 网页授权。日常使用不需要用户安装 Node.js、启动本机服务或执行终端命令。

插件在 Codex 中显示为 **NUV Studio**。安装标识继续使用 `nuv-canvas@nuv-canvas-agent`，以兼容已有安装和升级命令。

网站运营方维护模板出图时使用当前站点的 `studio_*` 工具，流程见[模板出图运营](skills/canvas/references/template-studio-operations.md)。后台运营凭证通过同站 `/mcp` 的 Bearer 请求头连接，只允许模板模块资源；普通 OAuth 管理员也可使用该工具集。完整权限覆盖工作流、素材、前台映射、发布与恢复，付费效果验证始终可选。以实际 `studio_get_capabilities` 返回为准，本仓库新增工具说明不代表后端已经部署。

画布 V13 支持通过 `update_node.patch.metadata` 编辑六种 `accent` 色标与最长 128 字符的稳定 `stackId`，传 `null` 清除对应字段，继续遵守画布和模板权限。3D 片场通过已开放的专用创建与编辑工具处理，不用普通 metadata 注入场景；拍摄来源仅作只读投影，生成结果的样片/正片标记由服务端继承。具体 Schema、错误和操作边界见 [画布技能](skills/canvas/SKILL.md)。

## 0.6.0（MCP v2 全面瘦身与能力对齐）

- **工具面大幅精简（213 → 41 开箱内置工具，零 `OutputSchema` 冗余）**：移除 33 个重复 `canvas_<op>`、13 个未完成主体作业工具、4 个退役服务端白模渲染工具，并将 38 个 `studio_*` 运营工具彻底隔离到 `/mcp/studio`（或 `nuv_ts_` 凭证）；Blender 导演台（`nuv-blender-public`）独立路由至专属 10 工具兼容面；模板、分享、归档、站内助手与视频去字幕全部开箱内置在默认 `/mcp`，无需改 URL 参数。
- **OAuth 自动发现完整权限**：未授权 `401 WWW-Authenticate` 自动声明 `canvas:read canvas:write canvas:run`，Antigravity、WorkBuddy、Cursor、Claude Code/Desktop、ChatGPT 等标准客户端登录即可直接生成与运行工作流（同时向后兼容存量读写令牌与 Blender）。
- **去打断式确认与去冗余往返**：所有工具支持直传 `canvasId`（兼容 `selectionToken`）；`canvas_generate`/`canvas_quote` 自动继承节点已配置的尺寸/画质/数量/音视频参数与上游连线参考素材；取消强制 `quoteToken`、手写 `idempotencyKey`、微秒时间戳与 1 MiB `stateVector` 搬运；写操作默认 `resultMode=summary`，模型列表默认轻量 `quickSpec`。
- **账务与并发修复**：`canvas_generate` 多张生图（`count>1`）自动并发扇出独立 `count=1` 子请求，各自独立租约、超时与扣费/退款，单张失败绝不影响已成功图片。
- **补齐 7 项平台新能力**：新增 `canvas_wait_run`（服务端挂起零 Token 等待）、`canvas_inspect_media`（原生 `ImageContent` 质检宫格与视频抽帧）、`canvas_decompose_image_layers`（AI 图层拆分，支持 NB3 按次与 Seedream 5.5 按层双计费）、`canvas_list_creative_apps` / `canvas_run_creative_app`、`canvas_web_artifacts`（Astra 代码视频与交互网页，含分享与切版本）、`canvas_build_workflow_blueprint`（15 种一键蓝图）与 `canvas_scene3d_build_sculta_prop`（Sculta 3D 造物）。
- **技能正文瘦身**：`skills/canvas/SKILL.md` 从约 125 KB 压缩至约 7 KB，按需拆分领域参考文档。

## 0.4.6

桌面端统一通过目标站点的远程 MCP 和网页 OAuth 接入。已有连接须核对目标站点，并能调用远程 `canvas_list` 和 `canvas_select`。旧本机桥已退役，遇到不支持 NUV OAuth 的客户端时停止接入并说明缺少的适配。

## 0.4.5（2026-12-06）

本版更新插件技能和参考资料：补齐 CN2 标准 HTTPS 入口映射、图片选项 v2、浏览器 3D 预演导出与历史后台任务恢复，并同步工作流运行态、创作工具和媒体操作说明。安装标识、生产 MCP URL、OAuth client 和 scopes 保持不变。

工具 Schema 随目标站点 App 发布提供；技能正文随公开 `nuv-canvas-agent` 插件版本更新。更新插件不会部署服务器、启用功能开关或迁移旧画布，也不要求正常连接强制重装。功能是否可用须核对目标站点实际工具目录、App/Collab 兼容版本、写入开关、服务配置和当前账号权限；测试站通过不代表生产已开放。

仍需按站点核对的能力包括：工作流与素材版本写入、创作剧本 V17、3D V2/V18 读写、图片 v2 对应真实路线的复杂度/GIF/SVG 能力，以及免费抠图服务。关闭新写入不改变已受理请求的原身份恢复；工具缺失或未开放时如实说明，不扩大权限或换键生成。

### 工作流运行态一致性

新运行/查询响应增加可选 `runtime.schemaVersion=1`，独立返回执行、结果交付、费用核验、暂停停止与产物数量。编排已经 `stopped/succeeded/failed` 时，已受理模型、交付或结算仍可能未完成；继续读取原 `runId`，不重新生成或反复停止。控制工具保留原动作回执，确认后通过查询工具获取当前事实。旧服务端未返回 runtime 时按原协议读取，不把缺字段解释为全部完成。具体规则见[完整工作流](skills/canvas/SKILL.md#完整工作流)。

### Agent 工具与追加要求

站内 Agent 新轮次由服务端通过 `CanvasAssistantToolBridge → CanvasAgentService` 复用 MCP 工具能力，保留站内会话、附件、确认和费用规则。旧浏览器执行器退役，历史任务仅查询和取消，不自动转为新任务重跑。站内 Agent 接入免费裁切、切图、插值增强、自托管抠图，以及素材读取、保存和原件下载，免费操作遵循用户现有确认设置。Remote MCP 原有媒体工具保持；新增只读 `canvas_search_images` 查询公开授权图库，保留真实来源和许可，不冒充全网搜索或自动导入。流程见[公开图库搜索](skills/canvas/references/public-image-search.md)。

新增 `canvas_steer_agent_turn` 沿原 turn、原预算和稳定指令身份追加要求，下一次推理应用，已规划或已确认的操作不变；不能用它替代拒绝审批或停止。网页同时支持独立会话并行及后台流观察。具体权限、查询、幂等和记忆规则见[创作预检与服务端助手](skills/canvas/references/creative-planning.md)。

## 服务端能力与兼容范围

安装后的默认连接仍是生产 `https://nuvhub.vip/mcp`；个人／团队生成历史七工具与 P0／P1 能力按目标站点实际公开 Schema 和权限使用，生产开放范围以部署与验证记录为准。未提供的工具不猜接口、不以重新生成代替读取，也不要求重装或扩大权限。

### 连接器教学

从画布右上角 **连接 Agent** 选择客户端，点击打开并发送提示词，或复制后粘贴发送。Agent 先检查已有 NUV 工具，缺少连接时按当前站点指南帮助安装、启用和发起授权；用户在 NUV 页面确认账号。连接后先 `canvas_list` → `canvas_select` → `canvas_get_state`，读取指定画布，提出三个创作方向并等待选择。首次提示词不新建、不修改、不运行生成。

Agent 接入指南位于目标站点 `/agent/connect.md`，完整工具说明位于 `/agent/mcp-reference.md`，普通用户教程位于 `/guide#remote-mcp`。桌面唤起或预填不等于消息已发送；客户端不允许 Agent 操作设置时，只说明用户必须完成的那一步。未适配客户端由平台补齐，不把协议调试交给用户。

公开插件内置生产地址 `https://nuvhub.vip/mcp`。只有提示词中的 MCP 目标为主站时默认安装该插件；测试站或代理站按本次原生 MCP Origin 建立独立连接，不覆盖插件内置 `infinite-canvas`，也不自动回退生产。教程修改不代表插件已发布或所有客户端已验收。

CN2 备用入口使用标准 HTTPS：`https://cn.nuvhub.vip` → `https://nuvhub.vip/mcp`，`https://canvas-cn.nuvhub.vip` → `https://canvas.nuvhub.vip/mcp`；历史 `https://cn.nuvhub.vip:3000` 与 `https://canvas-cn.nuvhub.vip:3000` 分别保留同一精确映射。这四个页面 Origin 不提供 MCP 或 OAuth 发现；页面及文档链接保留实际入口，连接、发现与授权沿对应原站，`canvas_select.webUrl` 返回该原站属于正确映射。下文的目标站点与同源约束均按本次原生 MCP 站点核对，不泛化其他域名或端口。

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

### 大型建图与请求恢复

新增按需读取 `canvas_read_state`、完整建图 `canvas_prepare_edit_plan / canvas_get_edit_plan / canvas_commit_edit_plan`、编辑 `resultMode=summary` 与 `canvas_get_generation_request` 原请求结果查询。旧全量读写默认保持兼容；计划逐批原子、可部分完成，恢复沿原身份且不重发付费生成。配额、分页哈希、稳定引用与部署开关见[操作说明](skills/canvas/references/scalable-editing.md)。`canvas_get_generation` 继续按 resultId 读取独立历史，两者不能混用。

### 视频协议与参考素材

视频配置以 `canvas_list_generation_models` 返回的逻辑 selector、`videoSchema`、`inputs` 和路线为准，参考数量按模型能力校验，不固定为 16 项。SD2.5 JSON 视频与 OpenAI multipart、官方火山 Seedance 2.5 是独立协议；通过原有配置、估价、生成和查询工具使用，不传供应商密钥或直接调用上游，不因名称相近假定支持续写。SD2.5 目录可声明 4–30 秒、480P/720P/1080P、自适应比例、声音开关和最多 30 图/10 视频/10 音频；实际开放值与合法组合以当前站点目录和服务端校验为准。未知提交或下载失败恢复原任务，不重新生成扣费。

### P0／P1 与兼容边界

- **P0**：[创作预检与服务端助手](skills/canvas/references/creative-planning.md)说明只读诊断、Skill 发现、生成预检、按约束筛选视频模型，以及带显式文本预算和逐项审批的助手委派。诊断不是健康验收，预检不是报价或生成授权，候选不是质量排名，Skill 正文不授权执行；媒体费用需另行确认。
- **P1**：[创作剧本](skills/canvas/references/creative-script.md)说明 Canvas V17／ZIP15 的独立手工镜头与资产编辑、确定性结构检查，新格式写入默认关闭。旧 snapshot、Yjs、拉片与已受理任务按原兼容边界保留；结构检查不是 AI 视觉连续性验收，不承诺自动分支、整片生成或剪辑。
- 安装标识、marketplace、生产 MCP URL、OAuth client／scopes 不变。原请求未知时保留原键和参数，封包隐藏结构、跨站／跨空间权限与私有助手会话继续保护；归档仅用 ZIP，不恢复 LXF 入口。

## 安装和登录

普通用户先将画布面板中的提示词发送给 Codex。Agent 检查 **NUV Studio** 是否已安装启用，缺少时通过插件安装能力或插件界面完成，再发起授权。已有正常连接直接使用，不重复安装。

下面是 **Agent 执行安装时的接口参考**，不是要求用户打开终端的教程。仅在缺少 marketplace 或插件时执行对应步骤：

```bash
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

安装确认与网页授权由用户批准。在 NUV 账号选择页选中本次账号，点击“允许访问”。没有自动发起授权时，Agent 使用插件详情或 MCP 服务器的登录动作；具备终端能力时可调用：

```bash
codex mcp login infinite-canvas --scopes canvas:read,canvas:write,canvas:run
```

授权后重新发现当前对话的工具；只有客户端需要重新加载时，才提示用户新建对话或重开应用。不要把安装成功、打开授权页或 `mcp get` 查不到插件内置项单独当作连接结果，须实际读取目标画布确认。

插件内置 `infinite-canvas` 的入口为 `https://nuvhub.vip/mcp`，OAuth public client 为 `nuv-codex-public`，凭据由 Codex 管理。网页授权可以选择浏览器已验证的主站或代理站账号；一次授权只绑定所选站点账号，不能在运行时切换 tenant。估价、AI 生成和视频合成运行／查询需要 `canvas:run`；连接授权不替代每次生成费用确认，静态视频合成不扣积分。

测试站和代理站的画布提示词应按实际地址建立独立直连；不能因为插件内置生产地址可用就静默换成生产账号。普通流程不需要用户提供密码、浏览器会话或连接密钥。

### 选择主站或代理站账号

同一个浏览器可以同时保留不同站点的登录状态。支持账号发现的新版服务端会在代理站登录或注册成功后，通过顶层跳转登记这个浏览器的账号，再返回原站页面；账号选择页也会逐站检查已开放的代理域名及别名，未登录站点直接跳过，不弹登录框。同一个邮箱在不同站点仍是两个独立账号，不会自动合并。该服务端更新目前列入待测试，插件的统一 MCP 地址无需改变。

未完成自动检测时可重试或跳过，继续授权已有有效账号；站点网络页面无法打开时，使用浏览器后退返回账号选择页。手动输入域名和失效账号的“重新登录”入口收在“高级选项”，旧服务端仍使用原来的域名输入入口。手动验证未登录的站点时仍需先登录，完成后自动回到原授权事务。

切换站点或账号时，从插件详情或 MCP 设置重新授权并重新选择，然后新建 Codex 对话。旧 OAuth grant 和已经打开的对话不会自动切换账号。

退出网页登录、改密或原会话到期会使对应候选账号失效；已签发的 MCP 授权仍按自身到期与撤销状态生效，不因退出网页自动撤销。账号禁用和站点业务关闭继续在 MCP 请求时校验。

在目标站点画布右上角 **连接 Agent** 复制完整提示词交给 Agent；提示词包含真实站点、画布和接入指南，用户无需编辑配置。代理站与测试站使用独立 `nuv-site-*` 连接。下面仅供 Agent 配置时参考，示例值必须替换为本次实际站点和已核对的公开 Client ID：

```bash
codex mcp add nuv-site-your-agent-example-com --url https://your-agent.example.com/mcp --oauth-client-id nuv-codex-public --oauth-resource https://your-agent.example.com/mcp
codex mcp login nuv-site-your-agent-example-com --scopes canvas:read,canvas:write,canvas:run
```

第一步成功后再登录，已有相同连接只处理缺失的授权。直连不要求额外安装生产 marketplace 插件。

直连的 URL、OAuth resource 和授权页使用同一目标站点，并保留独立 MCP 名称。已有其他站点连接不覆盖；多条连接并存时，以用户提示词的站点和画布为准，真实读取返回后核对目标，不自动跨站回退。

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

图片报价为 `image_token` 时，展示五类每百万 Token 费率及预扣上限；成功后按供应商实际用量退差，不能把 `unitCredits=0` 解释为免费。未返回缓存字段按零命中处理，用量异常只恢复原请求，避免重复生成和计费。

多图 Token 请求由服务端拆为独立单图子请求。查询父键只读取状态和已保存结果；原键、原输入重放只补原期限内未受理的子项，不重发已受理图片。结果可先交付、费用另行待核验，`creditsReserved` 不是实际消费，`settlementStatus=review_required` 时不要换键生成。

单次生成入口对秘密 Prompt 或旧受保护模板的拒绝，不代表可信工作流也被禁止。真实运行权限允许时，公开节点或整封包可按上述工作流估价与运行，无需打开网页；秘密 Prompt 只由服务端读取。工具缺失或开关关闭时说明入口尚未开放，不通过复制、改结构或提升权限绕过。

云端撤销使用 `undo_edit` 指定本账号原编辑请求的幂等键，默认保留 30 天；重做是撤销前一次撤销。若目标字段已经被之后的操作修改，会明确拒绝覆盖。撤销不重新生成、不重做媒体处理，也不删除原始文件。

`canvas_derive_image` 沿用网页原图处理：裁切默认替换当前显示并保留旧图；放大创建相连图片生成节点；切分可以创建新节点或按明确映射分配给真实下游图片节点。`canvas_capture_video_frame` 使用明确毫秒时间创建独立图片素材节点，不读取网页播放头。整批源/目标发生变化会拒绝落图，避免覆盖用户后来的编辑。

图片 AI 抠图结果可显式单节点估价和重做；整组、选区及下游批量运行跳过其重新生成，仍允许引用已有结果。免费抠图 renderer 3 使用已配置的服务端引擎，可通过 `canvas_derive_image.operation=background_remove` 创建独立结果，无需生成报价；旧 renderer 1/2 沿原网页执行路径。服务未配置时如实说明，不自动改成付费处理。

模板保存返回草稿；版本列表、当前版本编辑、新版本创建、保存和发布都有独立工具，公开发布仍需明确意图并沿用既有审核与媒体就绪流程。模板插入与从模板新建画布是两个独立操作。分享链接读取最新已确认云端文档，撤销后旧请求重放不会恢复分享。评论使用真实当前身份，编辑、删除及发送遵循已有权限和用户明确意图。

素材库通过 `canvas_list_assets/save_assets/update_asset/delete_assets/insert_asset` 与网页共用，支持真实 `scope=personal|team`（团队必传 `workspaceId`）。保存节点或整封包当前显示的文本、图片、视频和音频；封包仅保存生成产出，隐藏资源输入及内部标题不导出。列表返回真实文件夹，`canvas_create_asset_folder` 可新建目录，保存的 `folderId` 与素材原子落盘。媒体使用所选空间稳定云副本，音频采用素材 snapshot V3 并插入为画布 V14 resource；旧 URL 项明确标记是否可远程插入，不把临时地址当永久素材。新版云媒体写入需服务端开启，已有 V2/V3 读取与恢复保持兼容；团队 viewer 只读，插入另行检查目标画布写权限。

以上能力以当前连接实际公开工具和服务端开关为准；远端不会读取浏览器本地 Blob、操作系统剪贴板或播放头，也不开放任意 URL 导入。蒙版编辑与图片复杂度、GIF/SVG 使用对应路线支持的版本化 `imageOptions`，见[图片选项 v1/v2](skills/canvas/SKILL.md#图片选项-v1v2)。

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

图片或视频参数不被所选模型支持时，保留用户显式参数并说明不支持项；视频 `defaultValue`、图片 `defaultSize/defaultQuality` 或允许的 `auto` 只作为替代候选。仅缺失值或用户已授权的默认回退可自动补齐，更换模型同样需要用户授权。配置必须提交完整合法组合；估价返回 `adjustments` 或实际默认值时，在确认价格前展示请求值与实际值，不把服务端拒绝说成已成功替换。

视频剪辑节点使用 `operation=video_composition`。图片、视频和音频素材通常先上传为具有稳定 `mediaId` 的节点并直接连接到剪辑节点；状态返回的节点片段保留 `sourceType=node|workflow_result` 和 `sourceNodeId`，已有 direct-media 片段则按 `sourceType=media/sourceId/mediaId` 原样保留。`output` 与 `tracks` 分别整块替换，因此修改前要读取最新状态，把变化合并进完整块后重传，并携带刚读取到的 `expectedRevision`；服务端只在 revision 未变化时写入，不能静默覆盖网页并发剪辑。输出支持五种比例、720p/1080p；V1 为 30fps，V2 支持 24/30/60fps，24/60 需要服务端已开放新版写入，省略 fps 保留当前值。读取旧配置或切换帧率不会重写旧片段时间，新增编辑使用整数微秒帧边界；不支持的输出请求会保留已有配置，新建时使用 `16:9 / 1080p / 30fps` 并告知用户。最多 4 条画面轨和 4 条音频轨，共 8 条；最多 100 个片段、12 份素材和 10 分钟，超限内容需要拆分，不能静默裁短。`canvas_run_video_composition` 使用稳定 UUID 幂等启动 FFmpeg 静态素材合成；保存返回的 `runId`，再用 `canvas_get_workflow_run` 跟踪编排终态，并核实可选 `runtime` 中原渲染与交付已经收口。响应返回 `runId/nodeId/status`、可选错误、attempts、results，以及可选 `canvas/runtime`；成功结果首次完成投影时 `canvas` 可带回同步后的画布。两者都要求画布写权限和 `canvas:run`，但不触发 AI 节点、不需要估价或 `quoteToken`，也不扣除任何积分。合成期间把节点所在 Group 折叠或嵌套不会丢弃成片，时间线 revision 变化时迟到结果只进入历史。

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

批次外层携带目标画布 `selectionToken` 和本批稳定 UUID `idempotencyKey`。独立工具 `canvas_disconnect_connections` 则直接传这两个字段及 `ids`，不传 `type`；它与批次共用服务端编辑契约。断线和重新连接可放在同一批，任一步无效则全部回滚。Remote MCP 规范名是 `delete_nodes/disconnect_connections`，按当前公开 Schema 调用，不猜未声明操作。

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

确需更新时，由 Agent 按以下接口核对来源和安装状态；普通用户不需要转到终端执行：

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

Agent 执行前结合本机 `codex --version` 和对应命令的 `--help` 核对；旧版不识别 `plugin` 或 OAuth 参数时需先更新 Codex。各命令独立一行，不依赖 bash/zsh 的续行语法。

## 常见问题

- 没有 `canvas_list` / `canvas_select`：插件方式检查安装、启用和插件详情的 MCP；直连方式检查对应 `nuv-site-*` 配置与授权，不要求额外装插件。新建对话验收，仍缺工具再重开 Codex。“当前没有已连接画布”应先通过远程列表和选择工具建立选择。
- 授权请求无效、授权过期或缺少 `canvas:run`：先从插件详情或“设置 → 插件 → MCP 服务器 → infinite-canvas”重新授权；界面无响应时再运行 `codex mcp login infinite-canvas`。不要手工编辑授权链接或粘贴 token。
- 授权后看到的不是目标站点画布：从插件详情或 MCP 设置重新授权，在账号选择页选中正确的主站或代理站账号，再新建对话。若使用固定站点的直连 MCP，确认 URL 与 `--oauth-resource` 都是同一个目标域名，并只启用该 MCP。
- 代理站估价提示模型或价格不可用：使用 `canvas_list_generation_models` 返回的本站逻辑模型 selector，不要填写物理渠道、模型名或 Billing Key；仍不可用时由代理运营人员检查该逻辑模型是否上架且零售/批发价是否完整。
- 画布选择失效或无权限：重新列出、选择并读取最新状态；不要自动新建同名画布。结构已变化则先按上方“写入确认与兼容处理”核对参数和落盘结果，不反复重装或覆盖整份快照。
- 幂等键冲突：同一键只能重试完全相同的请求；文件、节点、Prompt、模型、参数或计费账户变化后使用新 UUID。
- 上传或生成结果未知：查询原 `uploadId`，或用原 `idempotencyKey` 恢复同一请求；不要换键重复上传、生成或扣费。
- 生成节点 Prompt 没有更新：不要用 `content` 代替 Prompt；使用 `configure_generation.config.prompt` 写入，再读取最新状态。
- 图片或视频参数不支持：说明不支持项并提供目录默认值或合法候选；仅缺失值或已授权的回退可自动补齐。更换模型或显式参数先取得用户选择，再配置、重读和估价。
- 视频剪辑无法配置或合成：确认普通素材节点已有稳定 `mediaId` 且已直接连接，已有 direct-media 的 `sourceId/mediaId` 未丢失，轨道类型与素材类型一致，并检查最多 4 条画面轨 + 4 条音频轨（共 8 条）、100 片段、12 素材和 10 分钟上限；修改单项前读取最新状态，携带 `expectedRevision` 并重传合并后的完整 `output` 或 `tracks`，合成不需要 AI 估价或积分。
- 视频合成响应未知：用原 `idempotencyKey` 重试启动，或用返回的原 `runId` 调用 `canvas_get_workflow_run` 查询；查询会同步尚未写回的稳定结果，不要创建第二个合成任务。

## 连接故障排查

- 先区分缺少工具、OAuth 失败和有工具但读写失败。读写失败按“写入确认与兼容处理”核对，不把通用错误当成插件版本过期。
- `codex mcp get <名称>` 用于检查手动注册的 MCP；查不到插件内置项不等于插件失效，要结合插件详情和对话实际工具列表。正常远程配置保持不动。
- 授权无效时先在当前 MCP 设置重新授权，命令行可用 `codex mcp login <名称> --scopes canvas:read,canvas:write,canvas:run`。直连使用真实 `nuv-site-*` 名称，不能误登插件连接；服务端拒绝冲突 resource 时需核对 URL 和授权资源，不手工编辑授权链接或粘贴 token。
- 多画布/多进程各自维护选择和幂等身份；同图有依赖步骤顺序确认。服务端修复未部署前，更新插件说明不能根治连线或回执故障。
- 非视频同路线候选恢复共用首次上游提交起的 120 秒窗口：首候选遇可恢复错误或明确渠道失败复试一次，后续按优先级各试一次；鉴权或模型不可用直接后移。已受理未终结或已存结果继续恢复原任务，视频仍单次提交。Codex 不另建候选循环，实际情况查看服务端请求记录。

## 媒体增强

模型目录的 `purpose` 区分普通生成、图片超分与视频增强；沿用现有创建、配置、估价、执行和重读工具，无需打开网页。新版图片 HD 增强采用 `2X/4X/6X/8X`，目录线路显式声明 `upscaleSpecVersion=1`，按原图宽高分别乘倍率；旧 `1K/2K/4K` 继续按长边处理。管理员可显式开启 `outputPricing.schemaVersion=1` 的输出长边区间价；公开目录只给出 `outputPricingVersion=1` 和尺寸上限，服务端用可信 Original 解析实际输出，报价回执的 `imageOutput.billingMaxEdge` 才是计费档位。新视频逐帧规则为 `version=2/unit=frame/scale=1000000`，从 Original probe 帧率和帧数，SKU10 以清晰度、fps 和插值权重区分；旧 v7/v8 按秒规则与已受理请求保留。网页工具栏只提供一个 HD 增强新建入口，旧插帧节点仍可读取。免费通用模式使用 `local:image-upscale-v1`，需要在网页执行；远程工作流可读取其已有图片作为下游输入，不能替换为付费模型运行。具体参数与兼容边界见 `skills/canvas/SKILL.md`；本轮代码尚未测试或部署，实际能力以当前连接的目录和报价为准。

### 节点与 Group 执行开关（V19）

通过 `update_node.patch.enabled` / `update_group.patch.enabled` 设置布尔开关，详情和概览读取 `enabled`；缺省表示开启。组开关只影响本次有效值，不覆盖子节点或子组的局部开关。节点有效开启需自身和全部祖先组均开启。封包根允许切换，隐藏成员仍受保护。首次实际开关写入升级 V19 并原子保存旧文档备份；ZIP 使用 V17，复制和模板保留局部开关。

关闭的节点不创建执行 attempt、不收费；它连接到下游的输入仅在本次运行中移除，持久连线不变，**不递归跳过下游**。下游按剩余输入执行正常校验与估价；不足时在预扣前报原有输入错误。单节点、选区、组和整图运行保持相同规则。新运行冻结相关开关，报价后开关变化须重新准备；已受理请求沿原键查询/恢复，不受之后开关变化影响，也不重新收费。全关闭范围返回 `execution_disabled`，不是权限不足。

大型编辑计划允许 `update_group` 的标题、颜色和 `enabled`，以及专用节点的仅 `enabled` 修改，其他专用能力仍走独立工具。工作流快照继续受 8 MiB 上限约束；1000 节点行为覆盖不代表无限图或任意大正文均可运行。
