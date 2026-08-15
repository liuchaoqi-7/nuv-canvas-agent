# NUV Studio Codex Plugin

NUV Studio 插件通过远程 OAuth MCP 把 Codex 与 NUV Canvas 云画布连接起来。普通用户不需要安装 Node.js、下载 npm 包、启动本机服务或填写连接地址。

插件在 Codex 中显示为 **NUV Studio**。安装标识继续使用 `nuv-canvas@nuv-canvas-agent`，以兼容已有安装和升级命令。

## 安装和登录

添加公开 marketplace 并安装插件：

```bash
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

安装时按提示登录 NUV 并授权画布读取和修改权限。安装或更新后应完全退出 Codex/ChatGPT 桌面应用（Windows 还要从系统托盘退出）再重新打开，最后新建 Codex 对话。仅关闭对话或窗口可能继续复用旧进程中的工具表。估价和 AI 生成还需要 `canvas:run`，用于明确授权模型调用与积分扣除。授权未完成、已失效或旧授权缺少该 scope 时可重新登录：

```bash
codex mcp login infinite-canvas
```

插件固定连接 `https://nuvhub.vip/mcp`，OAuth public client 为 `nuv-codex-public`，凭据由 Codex 管理。普通流程不需要向对话提供账号密码、浏览器会话或任何连接密钥。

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
- 原子创建、更新、移动、删除和连接节点，管理平级 Group，并切换画布背景。
- 设置当前账号的个人视口，不影响其他 Workspace 成员。
- 把 Codex 中的图片、视频和音频附件分片直传对象存储，放置为媒体节点，或替换同类型节点的媒体。
- 先估算个人/企业计费账户的积分，再执行文本、图片、视频或音频单次生成并把稳定结果写回目标节点。
- 使用模型与路由、图片尺寸/质量/数量、视频时长/清晰度/声音/水印、音频音色/格式/语速/朗读指令等常用参数；实际可用项以模型能力为准。

附件上传不会把 Base64 或文件字节塞进 MCP。插件先建立与所选画布绑定的上传会话，再让 Codex 把分片直接 PUT 到短期地址，最后以 ETag 完成校验并取得稳定 `mediaId`。新建媒体节点需要位置；替换必须引用当前状态中的真实节点 ID 且媒体类型相同。生成前会先创建稳定 UUID，用它估价并让用户确认，再把同一 `idempotencyKey` 和短期签名 `quoteToken` 交给生成工具；幂等键或参数变化、令牌过期、当前最高价格超过已确认上限时会要求重新估价。首版不开放自动换线，实际扣费也不能超过签名上限。生成需要 OAuth `canvas:run`。

节点或 Group/DAG 工作流运行暂不支持，必须等服务端权威 planner、同节点串行租约、冻结计划和持久结果投影完整下沉，不能由 MCP 建立第二套简化调度。暂停/恢复、锁结构模板的普通用户远程生成、代理租户 resale `billingKey`、计费明细 UI 和任意 URL 导入也延期；普通画布和开放模板可执行单次生成并写回目标节点，平台管理员保留模板策略绕过。任意 URL 导入会在 SSRF、重定向和 DNS 重绑定防护完成后再开放。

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

- Codex 中没有 `canvas_list` / `canvas_select`，或提示“当前没有已连接画布”：先检查 `codex mcp get infinite-canvas`。本机命令/stdio 表示旧本地 MCP 正在抢占名称，按完整修复流程清理；远程 URL 正确时完全退出桌面应用再重开并新建对话。
- 授权请求无效、授权过期或缺少 `canvas:run`：运行 `codex mcp login infinite-canvas`，再从列出画布开始；不要手工编辑授权链接或粘贴 token。
- 画布选择失效、无权限或结构已变化：重新列出、选择并读取最新状态；不要自动新建同名画布或覆盖整份快照。
- 幂等键冲突：同一键只能重试完全相同的请求；文件、节点、Prompt、模型、参数或计费账户变化后使用新 UUID。
- 上传或生成结果未知：查询原 `uploadId`，或用原 `idempotencyKey` 恢复同一请求；不要换键重复上传、生成或扣费。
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
