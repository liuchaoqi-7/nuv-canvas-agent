# NUV Canvas Agent

本地 Canvas Agent 用来连接画布网页和用户电脑上的 Codex / Claude Code。本地开发时优先连接 `http://localhost:3000`，不需要先使用线上站点。

运行环境要求 Node.js 18 或更高版本，并确保启动 Codex App 的进程能从 `PATH` 找到随 Node.js 安装的 `npx`。

## 启动

```bash
npx -y nuv-canvas-agent@0.1.4
```

当前 npm 最新版是 `0.1.4`。首次运行 `npx` 会下载 Agent 及依赖，弱网、代理或空 npm 缓存下可能明显慢于后续启动；终端先用 `node --version` 和 `npx --version` 确认运行环境。若终端可以运行但 Codex App 无法启动 MCP，请让 App 进程也能读取同一套 Node.js / `npx` 的 `PATH`，然后完全退出并重新打开 Codex App。

本仓库开发时也可以直接运行：

```bash
npm --prefix canvas-agent install --no-package-lock
npm --prefix canvas-agent run dev
```

启动后会输出本机地址和 token：

```txt
Local URL: http://127.0.0.1:17371
Connect token: xxxxxx
```

在画布右上角点击 `Agent`，填入地址和 token 后连接。

Codex app 插件会读取启动输出里的 Local URL 和 Connect token，并直接打开画布网页地址；Canvas Agent 不负责生成画布打开 URL。

Connect token 是保存在 `~/.infinite-canvas/canvas-agent.json` 中的长期 connection bearer，会持续有效，直到本机配置被重建。它会短暂出现在 Agent 启动 stdout；插件为自动打开画布而读取它时，也会短暂进入 Codex 任务上下文。网页只在当前内存中保留 token，自动打开时仅通过 URL fragment 传递，读取后立即从地址栏清除，请求仅通过 `x-canvas-agent-token` header 携带。

Canvas Agent 默认只监听 `127.0.0.1`。网页第一次带正确 token 连接后，Canvas Agent 会记录该网页 Origin；之后其他 Origin 不能复用这个本地 Agent。切换到新的 NUV HTTPS 站点或本机开发地址时使用 `repair --origin`，不要删除整个配置文件。

## 0.1.4

- 新配置只读取专用的 `NUV_CANVAS_AGENT_PORT`，通用 `PORT` 不再改变 Agent 监听端口；已有配置继续以 `~/.infinite-canvas/canvas-agent.json` 中的 URL 为准。
- `repair` 新增显式 `--port <1-65535>`，可单独修改端口，也可与 `--origin` 同时使用。迁移前会检查目标端口并认证当前 Agent；旧配置 URL 上的未知服务会保留并绕过，目标端口未知占用则拒绝迁移，失败时保留或恢复原配置。

## 发布

`canvas-agent` 使用自己的 `package.json` 版本号，不跟私有主仓库版本绑定。推送到公开 Agent 仓库的 `main` 后，GitHub Actions 会检查 npm 上是否已经存在当前包版本；不存在时才发布 `nuv-canvas-agent`。

发布前需要在 GitHub 仓库 Secrets 中配置 `NPM_TOKEN`。

## Codex MCP

如果希望 Codex 终端能直接操作画布，需要先把 Canvas Agent 注册成 Codex MCP。

`mcp` 命令会先检查本机 Canvas Agent HTTP 桥接；没有运行时会自动启动一个本机后台 Agent，多个 Codex 对话复用同一实例，不需要再单独启动第二个 Agent。网页画布仍需打开并连接这个本机 Agent，未连接时 MCP 会明确返回“当前没有已连接画布”。同一配置 token 验证通过的旧版本会安全替换；其他服务或 token 不匹配的 Agent 仍按未知进程拒绝处理。

旧版 Agent 或其他服务占用 `17371` 时，先确认监听进程，只结束确认属于 Canvas Agent 的 PID：

```bash
lsof -nP -iTCP:17371 -sTCP:LISTEN
ps -p <PID> -o pid=,command=
kill <PID>
```

当前 `0.1.4` 可安全停止后台 Agent：

```bash
npx -y nuv-canvas-agent@0.1.4 stop
```

### 一键诊断

Agent 启动或连接异常时，先运行只读诊断：

```bash
npx -y nuv-canvas-agent@0.1.4 doctor --origin https://nuvhub.vip
```

它会分别检查 Node.js、npm registry 及实际发布版本、本机配置、Agent 端口与协议、网页 Origin、画布连接、Codex CLI 和内置 app-server。诊断不会结束端口进程，也不会重建或修改安全配置。需要交给程序处理时可加 `--json`；只要存在失败项，命令就会返回非零退出状态。

若 `doctor` 显示 Agent、协议和 Origin 正常，但仍提示“当前没有已连接的画布”，不要重复安装 npm 包：

1. Chrome 142 及更高版本从 HTTPS 站点访问 `127.0.0.1` 时需要“本地网络访问”（Local Network Access）权限。到当前 NUV 站点的浏览器站点设置中将该权限设为“允许”，再回到画布重连。
2. 确认地址栏 Origin 与命令中的 `--origin` 完全一致；切换站点后按下节执行 `repair --origin <当前 Origin>`。
3. 关闭其他 NUV Canvas 标签页或窗口，只保留一个画布重连。本地 Agent 同一时间只接受一个活动网页客户端。

### 修复站点绑定和监听端口

升级或切换 NUV 站点后，可以保留本机 token、画布工作空间和 Codex thread 记录并重绑 Origin：

```bash
npx -y nuv-canvas-agent@0.1.4 repair --origin https://nuvhub.vip
```

`0.1.4` 可以显式迁移已有配置的监听端口，或同时迁移端口并重绑 Origin：

```bash
npx -y nuv-canvas-agent@0.1.4 repair --port 17371
npx -y nuv-canvas-agent@0.1.4 repair --origin https://nuvhub.vip --port 17371
```

端口只接受 `1-65535`。Origin 只接受 `nuvhub.vip`、一层 `*.nuvhub.vip` HTTPS Origin 或 loopback 本机开发地址。命令会保留 token、未显式修改的 Origin、画布工作空间和 Codex thread 记录；迁移前后只停止能用当前 token 认证的 Agent。旧配置 URL 被宿主业务服务等未知进程占用时不会停止该进程，仍可迁移到空闲目标端口；目标端口被未知进程占用时拒绝迁移且不改配置。只修复 Origin 时没有新目标端口，因此仍会拒绝旧 URL 上的未知占用。

### Codex app 插件

仓库内提供了 Codex app 插件：`plugins/infinite-canvas`。在 Codex app 中添加本仓库的 marketplace 后，可以安装显示名为 `NUV Studio` 的插件；它默认注册生产 OAuth Remote MCP `infinite-canvas`，普通用户不需要启动本地 Agent。安装标识继续使用 `nuv-canvas@nuv-canvas-agent`，本地兼容模式应显式使用独立 MCP 名称 `infinite-canvas-local`。

添加本地 marketplace 时建议使用仓库绝对路径，避免 Codex 从其他工作目录解析失败：

```bash
cd /path/to/nuv-canvas-agent
codex plugin marketplace add "$(pwd)"
codex plugin add nuv-canvas@nuv-canvas-agent
```

已有用户不会仅因 npm 或 marketplace 更新而自动刷新插件配置。若升级提示 marketplace 不是 Git 来源，或缺少 `canvas_list`，使用下面的完整修复；它会清理旧文档曾注册的同名本地 MCP，再从 Git 重新安装 Remote MCP 插件：

```bash
codex plugin remove nuv-canvas@nuv-canvas-agent
codex mcp remove infinite-canvas
codex plugin marketplace remove nuv-canvas-agent
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
codex mcp get infinite-canvas
codex mcp login infinite-canvas
```

确认 `infinite-canvas` 是指向 `https://nuvhub.vip/mcp` 的 `streamable_http` 后，完全退出 Codex/ChatGPT 桌面应用并重新打开，再新建对话；Windows 还要退出系统托盘进程。普通插件路径到此结束，不运行 npm。

下面仅属于本地兼容模式。需要本机网页桥接时通过 npm 启动 Agent：

```bash
npx -y nuv-canvas-agent@0.1.4 mcp
```

本地兼容模式只操作已连接的当前网页画布，需要 Local URL 和 Connect token；它不提供远程 `canvas_list` / `canvas_select`。普通用户应使用上面的 NUV Studio Remote MCP 插件。

Canvas Agent 启动后，给 Codex 添加 MCP：

```bash
codex mcp add infinite-canvas-local -- npx -y nuv-canvas-agent@0.1.4 mcp
```

本仓库开发时直接指向源码，实际使用必须替换为本机绝对路径：

```bash
codex mcp add infinite-canvas-local -- npx -y tsx /path/to/nuv-canvas-agent/canvas-agent/src/index.ts mcp
```

Canvas Agent 源码使用 TypeScript 编写，MCP 协议层使用官方 `@modelcontextprotocol/sdk`，工具入参使用 `zod` 描述。

MCP 的读写操作保留 Codex 工具审批；不要为这个 MCP 配置默认自动批准。画布侧边栏也会在实际写入前要求确认。

可用工具：

- `canvas_get_state`
- `canvas_get_selection`
- `canvas_export_snapshot`
- `canvas_apply_ops`
- `canvas_create_node`
- `canvas_create_text_node`
- `canvas_create_text_nodes`
- `canvas_create_config_node`（旧名称兼容，实际创建带生成能力的目标节点）
- `canvas_create_image_prompt_flow`
- `canvas_create_generation_flow`
- `canvas_generate_text`
- `canvas_generate_image`
- `canvas_generate_video`
- `canvas_generate_audio`
- `canvas_update_node`
- `canvas_update_node_text`
- `canvas_move_nodes`
- `canvas_resize_node`
- `canvas_delete_nodes`
- `canvas_connect_nodes`
- `canvas_select_nodes`
- `canvas_set_viewport`
- `canvas_run_generation`
- `canvas_create_group`
- `canvas_update_group`
- `canvas_delete_group`（只删除 Group 容器，保留成员节点）
- `canvas_run_group`
- `canvas_place_attachment`

`canvas_apply_ops` 示例：

```json
{
  "ops": [
    {
      "type": "add_node",
      "purpose": "resource",
      "nodeType": "text",
      "title": "标题",
      "position": { "x": 0, "y": 0 },
      "metadata": { "content": "文本内容" }
    }
  ]
}
```

`canvas_get_state` 会返回 Group、当前选中 Group，以及本轮聊天附件的 `id`、`kind` 等基础信息。放置附件时使用 `canvas_place_attachment`；指定 `targetNodeId` 时，附件类型必须与目标节点的 `image`、`video` 或 `audio` 类型一致，不指定目标节点则创建同类型素材节点。

## 侧边栏 Codex

本地面板会把提示词发送给 Canvas Agent。Canvas Agent 使用官方 `@openai/codex` CLI 的 `codex app-server --stdio` 启动并复用同一个 Codex thread，启动时会注入 `infinite-canvas` MCP 配置，但不为该 MCP 设置默认自动批准；真正执行画布修改前仍由网页侧边栏确认。

侧边栏会展示 Codex 返回的 `thread.started`、`turn.started`、`item.*`、`turn.completed` 等结构化事件；收到 app-server 的 `item/agentMessage/delta` 时，Canvas Agent 会转成 `item.updated`，网页会用同一条消息做真实流式更新，并把工具细节收进运行日志。

侧边栏上传或粘贴的附件会携带稳定的 `id` 和媒体 `kind` 发送给本机 Canvas Agent。图片会由 Canvas Agent 临时写入本机文件并作为 app-server `localImage` 输入传给 Codex，当前 turn 结束后立即清理；前端会提示附件体积，单次请求体限制为 30MB。

## Claude Code

Claude Code Adapter 代码暂时保留，但当前网页侧边栏只开放 Codex。后续开放 Claude 入口时，Canvas Agent 会调用本机 `claude -p --output-format stream-json` 并把流式 JSON 事件转发到侧边栏。

如果希望 Claude Code 也能操作画布，需要给 Claude Code 添加同一个 MCP。建议用 user scope，避免 Canvas Agent 从不同目录启动时找不到配置：

```bash
claude mcp add --scope user --transport stdio infinite-canvas -- npx -y nuv-canvas-agent@0.1.4 mcp
```

本仓库开发时可以改成：

```bash
claude mcp add --scope user --transport stdio infinite-canvas -- npx -y tsx /path/to/nuv-canvas-agent/canvas-agent/src/index.ts mcp
```

Canvas Agent 调用 Claude Code 时会默认带上 `--allowedTools mcp__infinite-canvas__*`，画布写操作仍由网页侧边栏确认。
