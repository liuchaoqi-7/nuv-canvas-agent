# NUV Canvas Codex Plugin

这个插件把 NUV Canvas 的网页画布、本机 Canvas Agent 与 Codex 连接起来。使用前需要 Node.js 18 或更高版本、Codex App 能从 `PATH` 找到随 Node.js 安装的 `npx`，以及支持 `codex plugin` 命令的 Codex App/CLI。

## 1. 安装插件

推荐直接添加公开 Git marketplace：

```bash
codex plugin marketplace add liuchaoqi-7/nuv-canvas-agent --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

安装后新建 Codex 对话，再说“打开 NUV Canvas”。插件固定使用匹配的 `nuv-canvas-agent@0.1.4`，不会跟随 `latest`。已有画布连接时直接继续操作；没有连接时打开选择页，不会默认新建画布。

当前 npm 最新版是 `0.1.4`。首次运行 `npx` 需要下载 Agent 及依赖，弱网、代理或空 npm 缓存下可能明显慢于后续启动。若终端可以运行 `npx --version`，但 Codex App 无法启动 MCP，请让 Codex App 的进程也能从 `PATH` 找到同一套 Node.js / `npx`，然后完全退出并重新打开 Codex App。

已有用户更新时必须刷新 marketplace、移除并重新添加插件，再新建 Codex 对话：

```bash
codex plugin marketplace upgrade nuv-canvas-agent
codex plugin remove nuv-canvas@nuv-canvas-agent
codex plugin add nuv-canvas@nuv-canvas-agent
```

开发本仓库时可以改用本地 marketplace：

```bash
cd /path/to/nuv-canvas-agent
codex plugin marketplace add "$(pwd)"
codex plugin add nuv-canvas@nuv-canvas-agent
```

## 2. 检查 Agent 健康

MCP 会自动探测并启动可由多个 Codex 对话复用的本机 Agent，不需要手动启动第二个进程。连接失败时运行只读诊断：

```bash
npx -y nuv-canvas-agent@0.1.4 doctor --origin https://nuvhub.vip
```

把 `--origin` 替换成实际画布站点。诊断会检查 Node.js、npm registry、配置文件、端口服务身份、版本、协议、Origin、网页连接、Codex CLI 和 app-server。它不会停止进程或重置安全配置，失败时返回非零状态；结构化输出使用 `--json`。

诊断提示 Agent 未运行时，可以单独启动：

```bash
npx -y nuv-canvas-agent@0.1.4
```

需要安全停止当前配置对应的 Agent 时使用：

```bash
npx -y nuv-canvas-agent@0.1.4 stop
```

当前插件为首次 `npx` 下载保留最多 180 秒启动窗口，并在启动 MCP 时清空宿主通用 `PORT`，避免宿主应用把 Agent 错误带到业务端口。

如果旧配置已经被宿主 `PORT` 写成错误端口，`0.1.4` 可修回默认端口，同时保留原 token、已授权 Origin 和 `canvases` 画布工作空间：

```bash
npx -y nuv-canvas-agent@0.1.4 repair --port 17371
```

`--port` 可以单独使用，也可以与 `--origin` 一次完成端口和站点修复；端口必须在 `1-65535`。旧错误 URL 正被宿主业务服务等未知进程占用时不会停止该进程，但仍可迁移到空闲目标；目标端口已有服务时不会停止该进程或写入新配置。切换后新 Agent 未能就绪时会恢复旧配置，并尽力恢复原本正在运行的 Agent。只修复 Origin 时没有新目标端口，因此旧 URL 被未知服务占用仍会拒绝。

如果 `17371` 被旧版 Agent 或其他服务占用，先确认监听进程，只结束确认属于 Canvas Agent 的 PID：

```bash
lsof -nP -iTCP:17371 -sTCP:LISTEN
ps -p <PID> -o pid=,command=
kill <PID>
```

站点 Origin 与旧配置不一致时，使用受限修复命令保留 token 和画布工作空间并重绑当前 NUV 站点：

```bash
npx -y nuv-canvas-agent@0.1.4 repair --origin https://nuvhub.vip
```

## 3. 检查网页连接

在 Codex 中说“打开 NUV Canvas”后，插件先尝试读取当前已连接画布；没有连接时才读取 Agent 的 Local URL 和 Connect token，并打开画布选择页。网页应依次完成本地 Agent 可访问、协议 v2 连接、当前画布状态同步。

`doctor` 显示 Agent 正常但没有已连接画布时，不要重复安装 npm 包，按顺序检查：

1. Chrome 142 及更高版本需要当前 HTTPS 站点的“本地网络访问”（Local Network Access）权限。到浏览器的当前站点设置中将该权限设为“允许”，再回到画布重连。
2. 确认地址栏 Origin 与 `doctor --origin` 完全一致；切换生产、测试、代理域名或本机开发站点后运行 `repair --origin <当前 Origin>`。
3. 关闭其他 NUV Canvas 标签页或窗口，只保留一个画布重连。本地 Agent 同一时间只接受一个活动网页客户端。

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
