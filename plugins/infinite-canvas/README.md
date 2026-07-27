# NUV Canvas Codex Plugin

这个插件把 NUV Canvas 的本地 Canvas Agent MCP 打包给 Codex app 使用，让 Codex 能打开画布、读取当前节点、创建内容并触发生成流程。

## 安装

### AI 自动安装

把下面这段发给 Codex：

```text
请从 https://github.com/liuchaoqi-7/nuv-canvas-agent 安装 NUV Canvas Codex 插件。
请 clone 仓库到 ~/plugins/nuv-canvas-agent，确认 plugins/infinite-canvas/.codex-plugin/plugin.json 存在，
把 nuv-canvas-agent 加入 Codex marketplace，再安装 nuv-canvas 插件。
安装后请校验插件，并告诉我是否需要开启一个新对话来加载新技能和 MCP 工具。
```

### 手动安装

推荐把仓库 clone 到 Codex personal marketplace 默认会引用的位置：

```bash
mkdir -p ~/plugins
git clone https://github.com/liuchaoqi-7/nuv-canvas-agent.git ~/plugins/nuv-canvas-agent
```

确保 `~/.agents/plugins/marketplace.json` 中有 NUV Canvas 条目，注意 `path` 指向仓库里的插件子目录：

```json
{
  "name": "personal",
  "interface": {
    "displayName": "Personal"
  },
  "plugins": [
    {
      "name": "nuv-canvas",
      "source": {
        "source": "local",
        "path": "./plugins/nuv-canvas-agent/plugins/infinite-canvas"
      },
      "policy": {
        "installation": "AVAILABLE",
        "authentication": "ON_INSTALL"
      },
      "category": "Productivity"
    }
  ]
}
```

然后注册 personal marketplace 并安装插件：

```bash
codex plugin marketplace add ~
codex plugin add nuv-canvas@personal
```

安装后建议开启一个新的 Codex 对话，让新的 skill 和 MCP 工具完整加载。

### 本仓库开发调试

如果你就在 NUV Canvas Agent 仓库中调试插件，可以直接添加仓库自带 marketplace。建议使用仓库绝对路径，避免 Codex 从其他工作目录解析失败：

```bash
cd /path/to/nuv-canvas-agent
codex plugin marketplace add "$(pwd)"
codex plugin add nuv-canvas@nuv-canvas-agent
```

需要开发协议或排查固定 npm 包之外的问题时，可以安装 Agent 依赖，并让本机 Codex MCP 临时指向仓库源码；路径必须替换为本机绝对路径：

```bash
npm --prefix canvas-agent install --no-package-lock
codex mcp remove infinite-canvas
codex mcp add infinite-canvas -- npx -y tsx /path/to/nuv-canvas-agent/canvas-agent/src/index.ts mcp
npm --prefix canvas-agent run dev
```

重新注册 MCP 后需要新建 Codex 对话加载工具。网页侧边栏连接本机 Codex 只要求最后一条命令启动的 HTTP Agent 正常运行。

## 使用

1. 新建 Codex 线程后说“打开 NUV Canvas”。
2. 插件会确认当前仓库的本地画布服务是否已运行；使用正式部署时则打开用户提供的 NUV Canvas 地址。
3. 确认或启动后，插件会直接打开新建画布 URL，并自动尝试连接本地 Agent。
4. 画布打开后，让 Codex 读取或操作当前画布。

常用提示：

```text
打开 NUV Canvas
读取当前画布并总结节点结构
根据选中节点创建一组生图提示词
```

## 工作机制

插件固定使用与本次插件匹配的 Canvas Agent 版本；MCP 启动时会检查本机桥接，缺失时才拉起该版本的本地 Agent：

```bash
npx -y nuv-canvas-agent@0.1.1 mcp
```

Connect token 是保存在用户本机 Canvas Agent 配置中的长期 connection bearer。它会短暂出现在 Agent 启动 stdout；插件读取后自动打开画布时，也会短暂进入 Codex 任务上下文。页面只在当前内存中保存 token，跨路由时仅通过 URL fragment 传递并立即从地址栏清除；Canvas Agent 请求使用 `x-canvas-agent-token` 和 `x-canvas-agent-protocol-version: 2` header，不会把 token 放入查询参数。

## 旧版 Agent 恢复

如果 `17371` 被旧版 Agent 或其他服务占用，先确认监听进程，再只结束确认属于 Canvas Agent 的 PID：

```bash
lsof -nP -iTCP:17371 -sTCP:LISTEN
ps -p <PID> -o pid=,command=
kill <PID>
```

当前 `0.1.1` 可安全停止后台 Agent：

```bash
npx -y nuv-canvas-agent@0.1.1 stop
```

## 手动排查

优先本地启动画布：

```bash
cd web
bun install
bun run dev
```

然后启动固定版本的本地 Agent：

```bash
npx -y nuv-canvas-agent@0.1.1
```

手动排查时从 Agent 启动输出读取本地地址和 token。打开画布后，在 Agent 面板填写这两项；网页会在 `x-canvas-agent-token` 和 `x-canvas-agent-protocol-version: 2` 请求头中发送它们。不要通过页面点击来新建画布；`mode=new` 会让网页自动创建具体画布。

插件保持 `nuv-canvas-agent@0.1.1` 精确 pin，不默认自动批准 MCP 工具；插件版本和 Agent 版本必须同步发布，不使用 `latest`。
