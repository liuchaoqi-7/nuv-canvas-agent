---
name: open-canvas
description: 通过远程 MCP（v2）查找或新建 NUV Canvas 云画布，并按需打开网页画布。
---

# Open NUV Canvas

当用户要求打开、进入或操作 NUV Canvas 时，使用当前已连接的远程 NUV MCP（插件 `nuv-studio` 或自定义 `nuv-site-*`），通过 `canvas_list` 定位目标 `canvasId`。

## 连接与站点规则

- 沿用用户当前选定的连接（默认插件内置 `https://nuvhub.vip/mcp` 或自定义站点），一次 OAuth grant 只绑定授权页选中的一个主站或代理站账号。
- CN2 备用入口映射：`https://cn.nuvhub.vip` → `https://nuvhub.vip/mcp`，`https://canvas-cn.nuvhub.vip` → `https://canvas.nuvhub.vip/mcp`（旧 `:3000` 入口沿用相同映射）；不要把 MCP 地址改成备用域名。
- 远程工具列表缺少 `canvas_list` 时先检查连接，提醒用户在 Antigravity 打开 **Plugins → Installed → MCP Servers**（或 CLI `/mcp`）选中 `nuv-studio` 重新点击 **Authenticate** 完成浏览器授权，完成后新开对话验证。 缺少 `canvas:run` 时仍可按授权读取。仅在需要运行时处理所缺的权限。

## 执行步骤

1. 用 `canvas_list` 查找目标画布，可传 `query`、`scope` 或 `workspaceId`。选中 `items[].id` 作为 `canvasId`。目标明确就直接读取，只有多个对象无法区分时才请用户指定。
2. 用户明确要求新建时才调用 `canvas_create`，传 `title`、稳定 `idempotencyKey` 及适用的 `scope`（默认 `personal`）。返回 `canvasId` 与 `webUrl`。
3. 用 `canvas_get_state({canvasId})` 读取轻量概览。涉及该画布的工具按参数表传 `canvasId`。按需继续使用 `canvas` 技能。
4. 仅当用户明确要求在浏览器打开页面时，使用返回的 `webUrl`（或 `https://<当前站点Host>/canvas/<canvasId>`）打开；纯云端编辑与运行不需要浏览器保持在线。
