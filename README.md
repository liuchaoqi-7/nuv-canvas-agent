# NUV Studio Agent Plugins

NUV Studio connects mainstream AI Agent clients to NUV cloud canvases over remote
Streamable HTTP MCP and browser OAuth 2.1 (PKCE `S256`). The default production
endpoint is `https://nuvhub.vip/mcp`.

## Supported Clients in This Repository

| Client | Package Path | Setup Method |
| --- | --- | --- |
| **Codex** | `plugins/infinite-canvas/` | `codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main` then `codex plugin add nuv-canvas@nuv-canvas-agent` |
| **Claude Code** | `plugins/claude-code/` + `.claude-plugin/marketplace.json` | Install via Claude Code plugin marketplace, or run `claude mcp add --transport http --client-id nuv-claude-code-public --callback-port 18423 nuv-studio https://nuvhub.vip/mcp` and `/mcp` |
| **Google Antigravity** | `plugins/antigravity/` | `agy plugin install ./plugins/antigravity`, or add `https://nuvhub.vip/mcp` with Automatic OAuth (CIMD) |
| **DeepSeek Harness (0.3.0+)** | `plugins/deepseek-harness/` | In Harness **Plugins -> Add Plugin**, install `git+https://github.com/liuchaoqi-7/nuv-canvas-agent.git#main&path:/plugins/deepseek-harness` |
| **WorkBuddy (Tencent)** | `plugins/workbuddy/` + `.workbuddy-plugin/marketplace.json` | Direct local install (no review needed): add `https://nuvhub.vip/mcp` (`type: "http"`) to `~/.workbuddy/mcp.json` (auto OAuth via RFC 7591 DCR) and copy `plugins/workbuddy/skills/*` to `~/.workbuddy/skills/` |

For Cursor, Claude Desktop/Web, ChatGPT, and other Streamable HTTP MCP clients,
see the [NUV client connection guide](https://nuvhub.vip/agent/connect.md).

## Connect From a Canvas

1. Complete the one-time remote MCP installation and browser OAuth authorization
   for your client (see each client's README or the **连接 Agent** dialog in NUV).
2. Start a fresh conversation once connected, then copy or open the focused
   read-only canvas prompt from **连接 Agent**.
3. The Agent calls `canvas_list` -> `canvas_get_state({ "canvasId": "..." })`
   directly (no `canvas_select` needed in MCP v2), summarizes the canvas, and
   waits for your next instruction.

MCP v2 exposes **41 built-in user tools** directly on `/mcp` with zero
`OutputSchema` bloat, automatic `canvas:read canvas:write canvas:run` OAuth
scope discovery, server-side `canvas_wait_run`, visual `canvas_inspect_media`,
AI layer decomposition, Creative Center apps, Astra code video/pages, and
3D/Sculta tools. Template studio operator tools (`studio_*`) are isolated on
`/mcp/studio`.

The legacy local bridge and its npm setup are retired.

## Releases and Security

See [CHANGELOG.md](CHANGELOG.md) for release notes and [SECURITY.md](SECURITY.md)
for private vulnerability reporting. Released under [AGPL-3.0](LICENSE).
