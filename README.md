# NUV Studio

NUV Studio connects Codex to NUV cloud canvases over remote MCP and browser OAuth.
The default endpoint is `https://nuvhub.vip/mcp`.

## Connect from a canvas

Open the target canvas, choose **连接 Agent**, select your client, then send its
connection prompt. Complete account authorization in the NUV browser page.
After connecting, call `canvas_list` and `canvas_select` to identify the canvas
before reading it.

See the [NUV client connection guide](https://nuvhub.vip/agent/connect.md) for
Claude, Cursor and other clients. Each client needs its own compatible remote
OAuth setup. If setup cannot complete in that client, report the missing
adaptation and stop. The legacy local bridge and its npm setup are retired.

## Install in Codex

These commands install the Codex plugin from this marketplace:

```sh
codex plugin marketplace add https://github.com/liuchaoqi-7/nuv-canvas-agent.git --ref main
codex plugin add nuv-canvas@nuv-canvas-agent
```

Start a new conversation and ask Codex to list your canvases. Complete NUV
authorization when the browser opens. For a test or proxy site, follow its
canvas prompt to add that site's separate remote connection.

Read the [plugin guide](plugins/infinite-canvas/README.md) for OAuth login,
updates and capabilities. Tool availability follows the connected site's
deployment and your account permissions.

## Releases and security

See the [changelog](CHANGELOG.md) for release notes and
[security policy](SECURITY.md) for private vulnerability reporting.
The plugin is released under the [AGPL-3.0 license](LICENSE).
