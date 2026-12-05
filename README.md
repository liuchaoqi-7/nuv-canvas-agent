# NUV Studio Plugin and Canvas Agent

This repository contains the public **NUV Studio** Codex plugin and the optional local NUV Canvas Agent bridge. The plugin connects to the production OAuth Remote MCP by default, so regular users do not need Node.js, npm, a local port, or a connection token. The private NUV application, backend, deployment configuration, and product source code are not included in this repository.

## Repository contents

- `plugins/infinite-canvas/`: default OAuth Remote MCP plugin for Codex
- `canvas-agent/`: optional local HTTP bridge, MCP server, and Agent adapters for development or private deployments
- `.github/workflows/publish-canvas-agent.yml`: npm release workflow

## 0.4.5

This release updates the [plugin skills and reference guides](plugins/infinite-canvas/README.md) for workflow status and recovery, canvas operations, and media tools. Codex discovers the tools and options enabled on the connected site at runtime.

- The CN2 web entrances `https://cn.nuvhub.vip` and `https://canvas-cn.nuvhub.vip` use MCP and OAuth at `https://nuvhub.vip` and `https://canvas.nuvhub.vip` respectively. Test sites use their own connection settings.
- Image options v2 require support from the selected model route. Export new 3D preview videos in the browser and use MCP to inspect or recover previously accepted server jobs.
- The install identifier is `nuv-canvas@nuv-canvas-agent`. Its default endpoint is `https://nuvhub.vip/mcp` with OAuth client `nuv-codex-public` and the existing canvas scopes.

## 0.4.4 (2026-10-04)

Version **0.4.4** documented the original connector flow, generation history, and the initial creative planning and script tools.

- **Connector teaching:** on servers with the new UI, open **连接 Agent** at the top right of the canvas. Follow the connector's site-specific URL, same-origin OAuth resource, public client and exact callback instructions; do not overwrite the bundled connection or silently fall back to another tenant. Codex, Claude and Cursor use the provided prefilled entry points; ChatGPT follows the manual connector setup. Public clients do not require a Client Secret. Opening a client does not verify installation or authorization; client version, plan and real OAuth behavior require test-site verification. Legacy connection instructions remain available for older servers.
- **Personal/team generation history:** the source documentation covers these seven tools, only when the connected server actually exposes them:

  | Tool | Purpose |
  | --- | --- |
  | `canvas_list_generations` | Page through retained authoritative results |
  | `canvas_get_generation` | Read full content and metadata by resultId |
  | `canvas_preview_generation` | Obtain a temporary browsing preview |
  | `canvas_download_generation` | Obtain original-media download information |
  | `canvas_insert_generation` | Insert into an explicitly selected writable canvas |
  | `canvas_save_generation` | Save to the source space's asset library on request |
  | `canvas_delete_generation` | Delete independent history only on explicit request and with permission |

- **P0:** [creative planning and server assistant guidance](plugins/infinite-canvas/skills/canvas/references/creative-planning.md) covers read-only diagnostics, Skill discovery, non-generating preflight, constraint-based video candidates and assistant delegation with an explicit text budget and per-tool approvals. Diagnostics are not a service health test; preflight is not a quote or generation approval, and model candidates are not a quality ranking. Media costs need separate confirmation.
- **P1:** [creative script guidance](plugins/infinite-canvas/skills/canvas/references/creative-script.md) covers independent manual Shot/asset editing and deterministic structural checks in Canvas V17 / ZIP15. New-format writes are disabled by default; these checks do not establish visual continuity or promise automatic branching, full-film generation or editing.

Generation-history, P0 and P1 availability depends on the connected App/Collab versions, server rollout switches/service configuration, exposed tool schemas and current permissions. Verify on the explicitly selected test site first; production availability must follow actual deployment and verification records. Installing this plugin does not deploy servers, enable switches or migrate existing canvases. Missing tools are not an instruction to regenerate results, reinstall repeatedly or broaden privileges.

Privacy and compatibility remain intact: personal history is owner-only; team history requires current membership and the action's permissions. Billing-account choice does not change ownership. Temporary preview/download URLs are runtime references, never persistent canvas IDs or proof that a file was downloaded. Independent history, recent node results and saved copies have different deletion scopes; old deleted, dismissed or physically cleaned results are not restored. Never expose credentials, hidden package internals or another user's private assistant turns. Preserve original idempotency keys for unknown outcomes, legacy snapshot/Yjs and accepted-task recovery, and the optional local `nuv-canvas-agent@0.1.4` mode. Archives remain ZIP-only; no LXF entry point is reintroduced. See [the plugin README](plugins/infinite-canvas/README.md) for the full teaching and boundaries.

## Quick start

Install the NUV Studio Codex plugin and start a new conversation. The stable installation identifier remains `nuv-canvas@nuv-canvas-agent` for upgrade compatibility:

```bash
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

After installation, start a new Codex conversation and confirm that `canvas_list` is available. If tools are still missing, fully quit and reopen Codex (including the Windows system tray), then follow the connection-specific checks in [plugins/infinite-canvas/README.md](plugins/infinite-canvas/README.md). A canvas write error alone does not mean the plugin needs reinstalling.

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
