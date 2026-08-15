# NUV Studio Plugin and Canvas Agent

This repository contains the public **NUV Studio** Codex plugin and the optional local NUV Canvas Agent bridge. The plugin connects to the production OAuth Remote MCP by default, so regular users do not need Node.js, npm, a local port, or a connection token. The private NUV application, backend, deployment configuration, and product source code are not included in this repository.

## Repository contents

- `plugins/infinite-canvas/`: default OAuth Remote MCP plugin for Codex
- `canvas-agent/`: optional local HTTP bridge, MCP server, and Agent adapters for development or private deployments
- `.github/workflows/publish-canvas-agent.yml`: npm release workflow

## Quick start

Install the NUV Studio Codex plugin and start a new conversation. The stable installation identifier remains `nuv-canvas@nuv-canvas-agent` for upgrade compatibility:

```bash
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

After installation, fully quit and reopen the Codex/ChatGPT desktop app before starting a new conversation. On Windows, exit it from the system tray as well. If `canvas_list` is still missing, follow the complete recovery flow in [plugins/infinite-canvas/README.md](plugins/infinite-canvas/README.md); an old global `infinite-canvas` stdio MCP can otherwise override the plugin's Remote MCP.

The first canvas request opens the NUV OAuth authorization flow. Ask Codex to list your canvases, select an existing personal or Workspace canvas, then edit its structure, upload media, estimate generation costs, or generate text, images, video, and audio into a node. See [plugins/infinite-canvas/README.md](plugins/infinite-canvas/README.md) for commands, capabilities, and update instructions.

The npm package remains available only for the optional local compatibility mode:

```bash
npx -y nuv-canvas-agent@0.1.4 doctor --origin https://nuvhub.vip
```

To run from source:

```bash
git clone https://github.com/liuchaoqi-7/nuv-canvas-agent.git
cd nuv-canvas-agent
npm --prefix canvas-agent install --no-package-lock
npm --prefix canvas-agent run dev
```

For local Agent protocol and development details, see [canvas-agent/README.md](canvas-agent/README.md).

## Security

Remote access uses OAuth Authorization Code with PKCE and scoped canvas read, write, and optional generation permissions. Paid generation requires an estimate, explicit confirmation, and the `canvas:run` scope. The optional local Agent listens on loopback and protects non-public endpoints with a local bearer token. Do not publish OAuth credentials, generated local tokens, or local Agent configuration. Report security issues through GitHub private vulnerability reporting as described in [SECURITY.md](SECURITY.md).

## License

AGPL-3.0. See [LICENSE](LICENSE).
