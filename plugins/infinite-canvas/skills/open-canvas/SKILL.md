---
name: open-canvas
description: 打开 NUV Canvas 网页画布并自动连接本地 Canvas Agent。用户要求打开、启动、进入、使用 NUV Canvas 或画布时使用。
---

# Open NUV Canvas

当用户要求打开、启动、进入或使用 NUV Canvas 时，不要把 URL 交给用户手动复制，不要通过浏览器点击“新建画布”。优先快速拉起本地画布和本地 Canvas Agent，然后直接打开带 `mode`、`agentUrl` 的 URL；长期 connection bearer 的传递副本仅可放在 URL fragment，网页读取后会立即从地址栏清除，并用认证 header 建立连接。

## 默认打开方式

- 当前画布：先调用 `canvas_get_state`，已有连接时直接继续使用，不再打开网页
- 新建画布：`<画布网页地址>/canvas?mode=new&agentUrl=<Local URL>#agentToken=<Connect token>`
- 最近画布：`<画布网页地址>/canvas?mode=recent&agentUrl=<Local URL>#agentToken=<Connect token>`
- 自己选择：`<画布网页地址>/canvas?mode=choose&agentUrl=<Local URL>#agentToken=<Connect token>`

默认优先使用已经连接的当前画布；没有已连接画布时打开选择页，让用户选择已有画布或新建画布。只有用户明确要求新建或最近画布时，才自动使用对应模式。

## 工作流

1. 先调用 `canvas_get_state`。如果已经返回当前画布，且用户没有明确要求新建、最近画布或另选画布，直接使用当前画布并结束打开流程。
2. 如果当前仓库是 NUV Canvas 私有项目，优先使用当前仓库的 `web/` 前端。
3. 先检查本地端口归属：如果 `3000`、`3001` 等端口已被占用，必须用 `lsof`/`ps` 或服务输出确认监听进程的工作目录属于当前仓库的 `web/`，不能只因为端口存在就当成本地画布。
4. 如果已有当前仓库的 Next dev 服务，复用它并记录真实画布地址，例如 `http://localhost:3001`。
5. 如果没有当前仓库的服务，启动本地画布开发服务，默认在 `web/` 下运行 `bun run dev`；若默认端口被其他项目占用，改用空闲端口启动，例如 `bunx next dev --webpack -H 0.0.0.0 -p <空闲端口>`。不要执行构建或测试。
6. MCP 会自动尝试启动本机 Canvas Agent；如果尚未运行，则执行 `npx -y nuv-canvas-agent@0.1.4`。同一 token 的旧 Agent 会安全替换，未知端口进程不会被停止。
7. 确认真实画布地址后执行 `npx -y nuv-canvas-agent@0.1.4 repair --origin <画布网页地址的 Origin>`。该命令只允许 NUV HTTPS 站点或本机开发地址，只重绑 Origin 并保留 token、画布工作空间和 Codex 任务记录。
8. 从 `~/.infinite-canvas/canvas-agent.json` 读取 `Local URL` 和 token，不要让用户手动复制。token 是本机配置中的长期 connection bearer，读取时会短暂出现在 Codex 任务上下文，不要将它写入用户消息、日志或仓库文件。
9. 不走本地 Agent 的 `/open` 跳转；用户未明确指定时打开 `<真实画布地址>/canvas?mode=choose&agentUrl=<Local URL>#agentToken=<Connect token>`，明确要求新建或最近画布时分别使用 `mode=new`、`mode=recent`。
10. 页面读取 fragment 后会用 `x-canvas-agent-token` 和 `x-canvas-agent-protocol-version: 2` 连接本地 Agent，不会把 token 发送到查询参数。
11. 打开后再使用 `canvas_get_state` 检查画布是否已经连接；如果尚未连接，等待片刻再检查，不要改用其他站点，除非用户明确要求。

## MCP 启动失败

- `infinite-canvas` 工具不可用或 MCP 启动超时时，先在当前 Codex 终端检查 `node --version` 和 `npx --version`；任一命令不可用时，明确说明 Codex App 进程的 `PATH` 找不到 Node.js/npm，不要继续重试 MCP。
- `npx` 可用时，用 `npx -y nuv-canvas-agent@0.1.4 doctor --origin <画布 Origin>` 预热固定版本缓存并读取诊断；首次下载可以明显慢于后续启动，不要改用 `latest`。
- 缓存或 `PATH` 问题处理后，必须完全退出并重新打开 Codex App，然后新建 Codex 对话重新加载 MCP。只打开了网页或本地 Agent 不代表 Codex 已连接画布，仍须以 `canvas_get_state` 成功返回为准。

## 用户只安装插件时

- 如果当前工作区不是 NUV Canvas 私有源码仓库，用户给出部署地址时优先使用该地址；未给出时使用产品配置的正式地址作为 `<画布网页地址>`。
- 仍要通过本地 Canvas Agent 获取 token 后再打开最终 URL。
- 不要假设用户已经安装本仓库依赖；插件的 MCP 会通过 `npx -y nuv-canvas-agent@0.1.4 mcp` 使用固定版本的 Canvas Agent。

不要要求用户手动填写 URL、token 或复制 JSON。
