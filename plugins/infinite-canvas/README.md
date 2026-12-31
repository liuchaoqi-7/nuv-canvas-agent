# NUV Studio Codex Plugin

NUV Studio 插件通过远程 OAuth MCP 把 Codex 与 NUV Canvas 云画布连接起来。从目标画布复制提示词并发送给 Codex，由 Agent 帮助安装、连接和发起授权；用户只需确认安装与 NUV 网页授权。日常使用不需要用户安装 Node.js、启动本机服务或执行终端命令。

插件在 Codex 中显示为 **NUV Studio**。安装标识继续使用 `nuv-canvas@nuv-canvas-agent`，以兼容已有安装和升级命令。

## 0.7.0 功能与兼容范围

通过当前站点的 `/mcp` 使用 OAuth。先按 `tools/list` 和 `canvas_doctor` 确认授权及可用工具。配套服务完整启用时普通入口共有 43 项。旧站点可继续使用已提供的操作，不假设已启用风格、校色或 3D 编辑。

- 读大画布先看概览，再读目标节点。采用完整游标和真实编辑回执，避免下载整图或重做已经受理的任务。
- 3D 编辑只传当前片场的短版本。无关图片交付不会使正常编辑失效。存在同场景冲突时重读并保留他人改动。
- `canvas_styles` 提供公开风格目录与一键导入。`canvas_color_suite` 使用已生成原件校色。光学暗房仍使用普通画布节点和工作流。
- 模板运营使用单独的 `/mcp/studio` 与对应权限，见 [模板运营](skills/canvas/references/template-studio-operations.md)。Blender 使用专属兼容连接。两者的工具清单各自独立。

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

把 `canvas_list` 返回的 `items[].id` 用作 `canvasId`，然后 `canvas_get_state` 读取轻量概览。确认站点、名称和真实 ID。已有明确目标就直接读，不重复选择或新建。只读交接阶段不运行、不改图、不花费积分。

## 明确创建画布

用户明确要求新建时，调用 `canvas_create` 并传入 `title` 和固定的 `idempotencyKey`。

```text
新建一张名为“秋季发布会”的个人画布
```

插件仍会先读取可访问画布，再执行明确的新建请求。列表为空、名称不存在、权限不足或选择过期都不会触发自动创建。

## 画布操作

以 [主技能与工具表](skills/canvas/SKILL.md) 和当前站点公开的参数为准。部分连接通过客户端前缀显示工具名。

| 任务 | 调用与参考 |
|---|---|
| 大画布与连线 | `canvas_apply_ops` 批量提交，先按 `canvas_get_editing_capabilities` 确认高级字段。[分页、回执和原请求恢复](skills/canvas/references/scalable-editing.md) |
| 模型与工作流 | `canvas_list_models` 选路线，按需 `canvas_quote`。单节点 `canvas_generate`，组、选区、下游或合成 `canvas_run_workflow`。[蓝图与创作中心](skills/canvas/references/creative-apps.md) |
| 追踪结果 | `canvas_wait_run` 按原身份等待，`canvas_control_run` 查看或控制。工作流停止时仍可能有交付在途。[站内助手](skills/canvas/references/creative-planning.md) |
| 附件和素材 | `canvas_media_upload` 依次调用 `prepare`、`parts` 和 `complete`，中途 `status` 查询，主动放弃才 `abort`。上传完成后 `canvas_media_place` 放回画布。原件下载用 `canvas_download_original`。素材库用 `canvas_assets`，生成历史用 `canvas_generations` |
| 生成后处理 | [暗房与三合一校色](skills/canvas/references/color-suite.md)、[图层拆分](skills/canvas/references/layer-decompose.md)、[字幕擦除](skills/canvas/references/video-subtitle-erasure.md) |
| 导演与剪辑 | [3D 预演](skills/canvas/references/scene3d-sculta.md)、[剧本](skills/canvas/references/creative-script.md)、[分镜](skills/canvas/references/video-storyboard.md)、[重拍](skills/canvas/references/video-retake.md)、[时间线](skills/canvas/references/video-timeline-v3.md) |
| 共享与迁移 | `canvas_templates` 管理模板，`canvas_share` 处理分享，`canvas_archive` 处理导入导出。保留模板来源、素材权限及原有租户 |

### 任务与费用

第一次发送可计费操作前保存对应工具支持的 UUID 请求键、账号、钱包、参数与预算。已有明确授权按原范围执行。超时沿原键、原任务查询，不能换键重发。工作流查看 `terminal`、`settled`、`succeeded` 和真实交付，创作应用仅查询时设置 `projectToCanvas=false`。普通画布编辑与生成分开。关闭网页后已受理的服务端工作流可继续，浏览器本地白模导出须保持画布和网页开启。

### 内容与质量

只操作可见节点与原件。`canvas_inspect_media` 按返回的预览格号和来源判断质量，无法解码的项目不得声称已核验。质检临时帧不能替代原始视频或正式截帧。保留旧版结果与配方身份，不能将受保护正文或配方公开。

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

不要默认删除已有 MCP 或 OAuth 配置。安装后新建对话验证 `canvas_list` 与 `canvas_get_state`，仍未加载再完全退出 Codex 并重新打开。

Agent 执行前结合本机 `codex --version` 和对应命令的 `--help` 核对；旧版不识别 `plugin` 或 OAuth 参数时需先更新 Codex。各命令独立一行，不依赖 bash/zsh 的续行语法。

## 常见问题

- 没有工具时先检查实际站点、插件启用情况、客户端授权及服务端 `tools/list`。重新加载只用于客户端仍持有旧工具清单时。
- 已有访问权限但无法执行时核对 `canvas_doctor`、`canvas:run`、画布写入权限、站点模型和付款账户。不要通过切换账号或另建画布来绕过权限。
- `scene3d_source_changed` 表示本次编辑没有覆盖新场景。重新读取最新场景，合并仍需的修改。返回 `readOnlyReason` 时只能先读取。
- 安装版本、MCP 连接状态与后端能力分别核对。不要在聊天中粘贴凭据、临时下载签名或带敏感参数的日志。
