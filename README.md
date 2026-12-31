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
   directly, summarizes the canvas, and
   waits for your next instruction.

With all user features configured, MCP v2 exposes **43 tools** on `/mcp`.
Check the connected site's `tools/list` and `canvas_doctor`. Version 0.7.0
adds guidance for style imports, color grading, scene revisions and paginated
reads. Use the original request ID when resuming a task. Template operations
use `/mcp/studio` and Blender uses its own compatibility surface.

## Releases and Security

See [CHANGELOG.md](CHANGELOG.md) for release notes and [SECURITY.md](SECURITY.md)
for private vulnerability reporting. Released under [AGPL-3.0](LICENSE).

## Checking the distribution

Run `node scripts/check-plugin.mjs` before publishing. To compare the examples and tool names with a fully configured V2 server, pass two JSON objects keyed by tool name and operation name, respectively. Use `node scripts/check-plugin.mjs tools.json operations.json`. The check runs offline and needs no account credentials.
