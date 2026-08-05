# NUV Canvas Codex Plugin

这个插件把 NUV Canvas 的网页画布、本机 Canvas Agent 与 Codex 连接起来。使用前需要 Node.js 18 或更高版本，以及支持 `codex plugin` 命令的 Codex App/CLI。

## 1. 安装插件

推荐直接添加公开 Git marketplace：

```bash
codex plugin marketplace add liuchaoqi-7/nuv-canvas-agent --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

安装后新建 Codex 对话，再说“打开 NUV Canvas”。插件固定使用匹配的 `nuv-canvas-agent@0.1.3`，不会跟随 `latest`。已有画布连接时直接继续操作；没有连接时打开选择页，不会默认新建画布。

开发本仓库时可以改用本地 marketplace：

```bash
cd /path/to/nuv-canvas-agent
codex plugin marketplace add "$(pwd)"
codex plugin add nuv-canvas@nuv-canvas-agent
```

## 2. 检查 Agent 健康

MCP 会自动探测并启动可由多个 Codex 对话复用的本机 Agent，不需要手动启动第二个进程。连接失败时运行只读诊断：

```bash
npx -y nuv-canvas-agent@0.1.3 doctor --origin https://nuvhub.vip
```

把 `--origin` 替换成实际画布站点。诊断会检查 Node.js、npm registry、配置文件、端口服务身份、版本、协议、Origin、网页连接、Codex CLI 和 app-server。它不会停止进程或重置安全配置，失败时返回非零状态；结构化输出使用 `--json`。

诊断提示 Agent 未运行时，可以单独启动：

```bash
npx -y nuv-canvas-agent@0.1.3
```

需要安全停止当前配置对应的 Agent 时使用：

```bash
npx -y nuv-canvas-agent@0.1.3 stop
```

如果 `17371` 被旧版 Agent 或其他服务占用，先确认监听进程，只结束确认属于 Canvas Agent 的 PID：

```bash
lsof -nP -iTCP:17371 -sTCP:LISTEN
ps -p <PID> -o pid=,command=
kill <PID>
```

站点 Origin 与旧配置不一致时，使用受限修复命令保留 token 和画布工作空间并重绑当前 NUV 站点：

```bash
npx -y nuv-canvas-agent@0.1.3 repair --origin https://nuvhub.vip
```

## 3. 检查网页连接

在 Codex 中说“打开 NUV Canvas”后，插件先尝试读取当前已连接画布；没有连接时才读取 Agent 的 Local URL 和 Connect token，并打开画布选择页。网页应依次完成本地 Agent 可访问、协议 v2 连接、当前画布状态同步。`doctor` 显示 Agent 正常但没有已连接画布时，应检查画布 Agent 面板、实际 Origin 和浏览器的 loopback/private network 限制，不要重复安装 npm 包。

Connect token 是本机配置中的长期 connection bearer。它只通过 URL fragment 短暂传给网页，页面读取后会立即从地址栏清除；后续请求使用 `x-canvas-agent-token` header。不要把 token 写入消息、日志或仓库文件。

连接完成后可直接使用：

```text
读取当前画布并总结节点结构
根据选中节点创建一组生图提示词
把这些节点整理成一个生成流程
```

## 开发调试

只有开发 Agent 源码或协议时才把 MCP 临时指向源码，路径必须替换成绝对路径：

```bash
npm --prefix canvas-agent install --no-package-lock
codex mcp remove infinite-canvas
codex mcp add infinite-canvas -- npx -y tsx /path/to/nuv-canvas-agent/canvas-agent/src/index.ts mcp
```

MCP 读写工具不默认自动批准，网页侧仍会在实际写入前确认。插件版本、npm 包版本和 `.mcp.json` pin 必须同步发布。
