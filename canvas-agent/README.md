# NUV Canvas Agent

本地 Canvas Agent 用来连接画布网页和用户电脑上的 Codex / Claude Code。本地开发时优先连接 `http://localhost:3000`，不需要先使用线上站点。

运行环境要求 Node.js 18 或更高版本。

## 启动

```bash
npx -y nuv-canvas-agent@0.1.3
```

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

当前 `0.1.3` 可安全停止后台 Agent：

```bash
npx -y nuv-canvas-agent@0.1.3 stop
```

### 一键诊断

Agent 启动或连接异常时，先运行只读诊断：

```bash
npx -y nuv-canvas-agent@0.1.3 doctor --origin https://nuvhub.vip
```

它会分别检查 Node.js、npm registry 及实际发布版本、本机配置、Agent 端口与协议、网页 Origin、画布连接、Codex CLI 和内置 app-server。诊断不会结束端口进程，也不会重建或修改安全配置。需要交给程序处理时可加 `--json`；只要存在失败项，命令就会返回非零退出状态。

### 修复站点绑定

升级或切换 NUV 站点后，可以保留本机 token、画布工作空间和 Codex thread 记录并重绑 Origin：

```bash
npx -y nuv-canvas-agent@0.1.3 repair --origin https://nuvhub.vip
```

该命令只接受 `nuvhub.vip`、一层 `*.nuvhub.vip` HTTPS Origin 或 loopback 本机开发地址；发现已认证的运行中 Agent 时会安全重启，未知端口进程不会被停止。

### Codex app 插件

仓库内提供了 Codex app 插件：`plugins/infinite-canvas`。在 Codex app 中添加本仓库的 marketplace 后，可以安装 `NUV Canvas` 插件；插件会注册兼容现有网页协议的 `infinite-canvas` MCP，并带上画布操作说明。

添加本地 marketplace 时建议使用仓库绝对路径，避免 Codex 从其他工作目录解析失败：

```bash
cd /path/to/nuv-canvas-agent
codex plugin marketplace add "$(pwd)"
codex plugin add nuv-canvas@nuv-canvas-agent
```

插件默认通过 npm 启动 MCP：

```bash
npx -y nuv-canvas-agent@0.1.3 mcp
```

使用时可以直接在 Codex 里说“打开 NUV Canvas”。插件优先复用已经连接的当前画布；没有连接时读取 Local URL 和 Connect token，并打开画布选择页，由用户选择已有画布或新建画布。如果自动连接失败，再检查画布网站和 Canvas Agent 是否都可用。

Canvas Agent 启动后，给 Codex 添加 MCP：

```bash
codex mcp add infinite-canvas -- npx -y nuv-canvas-agent@0.1.3 mcp
```

本仓库开发时直接指向源码，实际使用必须替换为本机绝对路径：

```bash
codex mcp add infinite-canvas -- npx -y tsx /path/to/nuv-canvas-agent/canvas-agent/src/index.ts mcp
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
claude mcp add --scope user --transport stdio infinite-canvas -- npx -y nuv-canvas-agent@0.1.3 mcp
```

本仓库开发时可以改成：

```bash
claude mcp add --scope user --transport stdio infinite-canvas -- npx -y tsx /path/to/nuv-canvas-agent/canvas-agent/src/index.ts mcp
```

Canvas Agent 调用 Claude Code 时会默认带上 `--allowedTools mcp__infinite-canvas__*`，画布写操作仍由网页侧边栏确认。
