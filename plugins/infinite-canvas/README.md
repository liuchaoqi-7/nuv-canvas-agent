# NUV Studio Codex Plugin

NUV Studio 插件通过远程 OAuth MCP 把 Codex 与 NUV Canvas 云画布连接起来。主站普通用户不需要安装 Node.js、下载 npm 包、启动本机服务或填写连接地址；代理站用户安装同一个插件后，再按本站域名添加一次远程 MCP。

插件在 Codex 中显示为 **NUV Studio**。安装标识继续使用 `nuv-canvas@nuv-canvas-agent`，以兼容已有安装和升级命令。

## 安装和登录

先在终端添加一次公开 marketplace：

```bash
codex plugin marketplace add liuchaoqi-7/nuv-canvas-agent --ref main
```

然后回到 Codex 插件页，找到 **NUV Studio** 并点击下载或安装。安装后通常会自动跳转到 NUV 网页授权；也可以在插件详情点击“授权/登录”，或到 **设置 → 插件 → MCP 服务器 → infinite-canvas** 手动授权。估价、AI 生成和视频合成运行/查询需要 `canvas:run`；AI 生成可能按确认的估价扣除积分，静态视频合成不扣积分。

授权后新建 Codex 对话。旧对话不会自动加载新工具。插件页无法完成安装时，才使用命令行兜底：

```bash
codex plugin add nuv-canvas@nuv-canvas-agent
```

授权未完成、已失效或旧授权缺少 `canvas:run` 时，先从插件详情或 MCP 服务器设置重新授权；界面没有响应时再运行：

```bash
codex mcp login infinite-canvas
```

插件内置的 `infinite-canvas` 固定连接主站 `https://nuvhub.vip/mcp`，OAuth public client 为 `nuv-codex-public`，凭据由 Codex 管理。主站普通流程不需要向对话提供账号密码、浏览器会话或任何连接密钥。

### 代理站登录

代理站继续安装同一个 **NUV Studio** 插件，但必须把命令中的域名替换为自己实际登录的代理域名，并使用一个独立 MCP 名称：

```bash
codex mcp add nuv-agent-your-site \
  --url https://your-agent.example.com/mcp \
  --oauth-client-id nuv-codex-public \
  --oauth-resource https://your-agent.example.com/mcp
codex mcp login nuv-agent-your-site --scopes canvas:read,canvas:write,canvas:run
```

授权页必须打开同一个代理域名，并登录该代理站账号。主站与各代理站的授权相互隔离，不能用 `nuvhub.vip` 的登录或 token 操作代理画布。完成后在 **设置 → 插件 → MCP 服务器** 暂时停用主站 `infinite-canvas`，只保留当前代理 MCP 启用，再新建对话；切回主站时反向启用即可，避免两个同名画布工具同时出现。

代理用户不需要查看或填写 Billing Key，也不能改用物理渠道或模型名。插件使用本站公开的逻辑模型估价，显示代理零售价；确认后由服务端同时按零售价结算用户钱包、按批发价结算代理批发钱包。文本、图片、视频和音频单节点生成均适用，静态视频合成仍不扣积分。

## 选择已有画布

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

## 当前远程能力

- 列出个人和 Workspace 画布。
- 选择已有画布或按明确请求创建画布。
- 读取允许远程展示的节点、连线、平级 Group、常用生成配置、稳定媒体引用、近期结果和个人视口。
- 列出当前站点公开的模型候选 selector、图片档位与视频参数 schema；所选计费账户是否可用最终由估价校验。
- 原子创建、更新、移动、删除和连接节点，管理平级 Group，切换画布背景，并配置生成 Prompt、模型、线路与常用参数。
- 创建和设置卡片或透明文本框，包括横排/竖排、字号和文字颜色。
- 设置当前账号的个人视口，不影响其他 Workspace 成员。
- 把 Codex 中的图片、视频和音频附件分片直传对象存储，放置为媒体节点，或替换同类型节点的媒体。
- 先估算个人/企业计费账户的积分，再执行文本、图片、视频或音频单次生成并把稳定结果写回目标节点。
- 使用模型与路由、图片尺寸/质量/数量、视频时长/清晰度/声音/水印、音频音色/格式/语速/朗读指令等常用参数；实际可用项以模型能力为准。
- 创建视频剪辑节点，把直连的稳定图片、视频和音频素材编排为最长 10 分钟的多轨时间线，并执行不计费的静态 MP4 合成。

附件上传不会把 Base64 或文件字节塞进 MCP。插件先建立与所选画布绑定的上传会话，再让 Codex 把分片直接 PUT 到短期地址，最后以 ETag 完成校验并取得稳定 `mediaId`。新建媒体节点需要位置；替换必须引用当前状态中的真实节点 ID 且媒体类型相同。生成 Prompt 使用 `configure_generation`，不能用文本正文 `content` 代替；视频配置会双向同步 `seconds↔duration`、`videoQuality↔resolution`、`size↔aspectRatio`、声音和水印的公共/高级字段，同时提交冲突值时公共字段优先。配置后重新读取状态，估价与生成显式重传完整实际配置；这两个执行接口仍会拒绝调用方直接提交的冲突值。生成前会先创建稳定 UUID，用它估价并让用户确认，再把同一 `idempotencyKey` 和短期签名 `quoteToken` 交给生成工具；幂等键或参数变化、令牌过期、当前最高价格超过已确认上限时会要求重新估价。首版不开放自动换线，实际扣费也不能超过签名上限。AI 生成和视频合成运行/查询都需要 OAuth `canvas:run`。

图片或视频参数不被所选模型支持时，插件不会只因该参数停止任务。视频优先采用参数定义的 `defaultValue` 或允许的 `auto`；图片采用模型目录返回的 `defaultSize/defaultQuality`，当前为 `auto/auto` 的默认 1K 路由。当前模型不可用或没有兼容默认路由时改用同类型目录中 `isDefault` 模型，并在写配置和估价前明确告知“请求值 → 实际值”。估价响应的 `adjustments` 会逐项返回请求值与实际值，同时返回实际图片 `size/quality` 和补齐省略默认值后的完整视频 `videoParams`；Codex 必须在确认价格前展示这些调整。逻辑模型在估价端也会执行同一默认回退，物理模型、缺少权威参数 Schema、没有兼容默认路线或回退后仍非法的配置才会明确失败。

视频剪辑节点使用 `operation=video_composition`。图片、视频和音频素材通常先上传为具有稳定 `mediaId` 的节点并直接连接到剪辑节点；状态返回的节点片段保留 `sourceType=node|workflow_result` 和 `sourceNodeId`，已有 direct-media 片段则按 `sourceType=media/sourceId/mediaId` 原样保留。`output` 与 `tracks` 分别整块替换，因此修改前要读取最新状态，把变化合并进完整块后重传，并携带刚读取到的 `expectedRevision`；服务端只在 revision 未变化时写入，不能静默覆盖网页并发剪辑。输出支持五种比例、720p/1080p 和固定 30fps；不支持的输出请求会保留已有配置，新建时使用 `16:9 / 1080p / 30fps` 并告知用户。最多 4 条画面轨和 4 条音频轨，共 8 条；最多 100 个片段、12 份素材和 10 分钟，超限内容需要拆分，不能静默裁短。`canvas_run_video_composition` 使用稳定 UUID 幂等启动 FFmpeg 静态素材合成；保存返回的 `runId`，再用 `canvas_get_workflow_run` 轮询到终态。响应返回 `runId/nodeId/status`、可选错误、attempts、results 和可选 `canvas`；成功结果首次完成投影时 `canvas` 可带回同步后的画布。两者都要求画布写权限和 `canvas:run`，但不触发 AI 节点、不需要估价或 `quoteToken`，也不扣除任何积分。合成期间把节点所在 Group 折叠或嵌套不会丢弃成片，时间线 revision 变化时迟到结果只进入历史。

通用 AI 节点或 Group/DAG 工作流运行暂不支持，必须等服务端权威 planner、同节点串行租约、冻结计划和持久结果投影完整下沉，不能由 MCP 建立第二套简化调度。专用视频剪辑的静态合成不属于 AI DAG 运行，已经开放。暂停/恢复、锁结构模板的普通用户远程生成、计费明细 UI 和任意 URL 导入仍延期；主站和代理站的普通画布及开放模板都可执行单次生成并写回目标节点，平台主管仍按既有模板策略处理。任意 URL 导入会在 SSRF、重定向和 DNS 重绑定防护完成后再开放。

## 更新插件

Git marketplace 已正常配置时，可以快速升级并重装：

```bash
codex plugin marketplace upgrade nuv-canvas-agent
codex plugin remove nuv-canvas@nuv-canvas-agent
codex plugin add nuv-canvas@nuv-canvas-agent
```

如果升级提示“不是已配置的 Git marketplace”，或重装后仍没有 `canvas_list` / `canvas_select`，执行一次完整修复。该流程会移除可能抢占同名服务的旧本地 MCP，再从明确的 Git 地址重新注册插件：

```bash
codex plugin remove nuv-canvas@nuv-canvas-agent
codex mcp remove infinite-canvas
codex plugin marketplace remove nuv-canvas-agent
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
codex mcp get infinite-canvas
codex mcp login infinite-canvas
```

`codex mcp remove infinite-canvas` 在这里专门清理旧版曾注册的本地 `npx`/stdio 服务；未找到时可继续。修复后 `codex mcp get infinite-canvas` 必须显示 `transport: streamable_http` 和 `https://nuvhub.vip/mcp`，不能显示 `command`、`npx` 或 `stdio`。然后完全退出桌面应用并重新打开，再新建对话。

## 常见问题

- Codex 中没有 `canvas_list` / `canvas_select`，或提示“当前没有已连接画布”：先在插件页确认 NUV Studio 已安装并启用，再完全退出 Codex、重新打开并新建对话。仍缺少时再检查 `codex mcp get infinite-canvas`；本机命令/stdio 表示旧本地 MCP 正在抢占名称。
- 授权请求无效、授权过期或缺少 `canvas:run`：先从插件详情或“设置 → 插件 → MCP 服务器 → infinite-canvas”重新授权；界面无响应时再运行 `codex mcp login infinite-canvas`。不要手工编辑授权链接或粘贴 token。
- 代理站授权后仍只看到主站画布：代理 MCP 的 URL 和 `--oauth-resource` 必须都是同一个代理域名；停用主站 `infinite-canvas`，只启用代理 MCP 后新建对话。不要在主站授权页登录代理账号，也不要复用主站 token。
- 代理站估价提示模型或价格不可用：使用 `canvas_list_generation_models` 返回的本站逻辑模型 selector，不要填写物理渠道、模型名或 Billing Key；仍不可用时由代理运营人员检查该逻辑模型是否上架且零售/批发价是否完整。
- 画布选择失效、无权限或结构已变化：重新列出、选择并读取最新状态；不要自动新建同名画布或覆盖整份快照。
- 幂等键冲突：同一键只能重试完全相同的请求；文件、节点、Prompt、模型、参数或计费账户变化后使用新 UUID。
- 上传或生成结果未知：查询原 `uploadId`，或用原 `idempotencyKey` 恢复同一请求；不要换键重复上传、生成或扣费。
- 生成节点 Prompt 没有更新：不要用 `content` 代替 Prompt；使用 `configure_generation.config.prompt` 写入，再读取最新状态。
- 图片或视频参数不支持：视频采用 `defaultValue` 或允许的 `auto`；图片采用目录返回的 `defaultSize/defaultQuality`，当前为 `auto/auto`。没有兼容默认路由时改用目录默认模型，并先说明替代后的实际配置再估价。
- 视频剪辑无法配置或合成：确认普通素材节点已有稳定 `mediaId` 且已直接连接，已有 direct-media 的 `sourceId/mediaId` 未丢失，轨道类型与素材类型一致，并检查最多 4 条画面轨 + 4 条音频轨（共 8 条）、100 片段、12 素材和 10 分钟上限；修改单项前读取最新状态，携带 `expectedRevision` 并重传合并后的完整 `output` 或 `tracks`，合成不需要 AI 估价或积分。
- 视频合成响应未知：用原 `idempotencyKey` 重试启动，或用返回的原 `runId` 调用 `canvas_get_workflow_run` 查询；查询会同步尚未写回的稳定结果，不要创建第二个合成任务。
- 普通用户不需要 npm。本地 `nuv-canvas-agent@0.1.4` 仅用于开发、私有部署和兼容模式。

更新后可用下面的命令确认 `infinite-canvas` 已显示为远程 HTTP MCP，而不是本机命令：

```bash
codex mcp get infinite-canvas
```

## 连接故障排查

- `marketplace upgrade` 提示“不是已配置的 Git marketplace”时，不能继续从原快照反复 remove/add 插件；按完整修复流程删除该 marketplace，并用完整 Git URL 重加。
- 授权页显示“授权请求无效”时，先完成插件修复，再运行 `codex mcp login infinite-canvas`。服务端兼容值完全相同的重复 `resource`，但会继续拒绝冲突参数。
- Codex 提示“当前没有已连接画布”或声称缺少 `canvas_list` / `canvas_select` 时，用 `codex plugin list` 和 `codex mcp get infinite-canvas` 确认插件为 enabled、MCP 为远程 streamable HTTP。若显示本机 `command`、`npx` 或 stdio，清理同名旧本地 MCP；若远程配置正确，完全退出桌面应用并重开后新建对话。仍缺工具时先更新 Codex App/CLI，再提供这两条命令的脱敏输出排查。
- 普通远程模式不需要安装或更新 npm。只有显式配置 `infinite-canvas-local` 时才使用下面的本地 Agent。

## 本地高级模式

开发 Canvas Agent、使用私有部署或需要保留本机网页桥接时，可以继续使用独立的 `nuv-canvas-agent@0.1.4`。它不再是默认插件依赖，并使用不同的 MCP 名称，避免与远程工具混淆：

```bash
codex mcp add infinite-canvas-local -- npx -y nuv-canvas-agent@0.1.4 mcp
```

本地 Agent 的启动、诊断、修复和连接安全说明见 npm 包 README。只有用户明确要求本机模式时才应使用 `infinite-canvas-local`；默认始终使用远程 `infinite-canvas`。
