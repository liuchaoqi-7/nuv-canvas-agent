# NUV Canvas Codex Plugin

这个插件通过远程 OAuth MCP 把 Codex 与 NUV Canvas 云画布连接起来。普通用户不需要安装 Node.js、下载 npm 包、启动本机服务或填写连接地址。

## 安装和登录

添加公开 marketplace 并安装插件：

```bash
codex plugin marketplace add liuchaoqi-7/nuv-canvas-agent --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

安装时按提示登录 NUV 并授权画布读取和修改权限，然后新建 Codex 对话。授权未完成或已失效时可重新登录：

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

插件先调用 `canvas_list`，再用真实画布 ID 调用 `canvas_select`。选择结果中的 `selectionToken` 只在当前对话的后续工具调用间传递，每次 `canvas_get_state` 和 `canvas_apply_ops` 都会显式携带它，不需要用户查看或复制。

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
- 读取允许远程展示的节点、连线和平级 Group 结构。
- 原子创建、更新、移动、删除和连接节点，管理平级 Group，并切换画布背景。

媒体上传与替换、附件、AI 生成、节点或 Group 运行、模型参数、估价与计费、视口控制暂不属于远程 MCP 的当前范围。本地 Canvas Agent 继续提供原有网页连接和本机 Codex 能力。

## 更新插件

已有用户需要刷新 marketplace、重新安装插件并新建 Codex 对话：

```bash
codex plugin marketplace upgrade nuv-canvas-agent
codex plugin remove nuv-canvas@nuv-canvas-agent
codex plugin add nuv-canvas@nuv-canvas-agent
```

更新后可用下面的命令确认 `infinite-canvas` 已显示为远程 HTTP MCP，而不是本机命令：

```bash
codex mcp get infinite-canvas
```

## 本地高级模式

开发 Canvas Agent、使用私有部署或需要保留本机网页桥接时，可以继续使用独立的 `nuv-canvas-agent@0.1.4`。它不再是默认插件依赖，并使用不同的 MCP 名称，避免与远程工具混淆：

```bash
codex mcp add infinite-canvas-local -- npx -y nuv-canvas-agent@0.1.4 mcp
```

本地 Agent 的启动、诊断、修复和连接安全说明见 npm 包 README。只有用户明确要求本机模式时才应使用 `infinite-canvas-local`；默认始终使用远程 `infinite-canvas`。
