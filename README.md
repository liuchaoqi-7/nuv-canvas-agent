# NUV Canvas Agent

NUV Canvas Agent is the public local bridge for connecting NUV Canvas with Codex and other MCP clients. The private NUV application, backend, deployment configuration, and product source code are not included in this repository.

## Repository contents

- `canvas-agent/`: local HTTP bridge, MCP server, and Agent adapters
- `plugins/infinite-canvas/`: NUV Canvas plugin for Codex
- `.github/workflows/publish-canvas-agent.yml`: npm release workflow

## Quick start

After `nuv-canvas-agent@0.1.0` is published to npm:

```bash
npx -y nuv-canvas-agent@0.1.0
```

To run from source:

```bash
git clone https://github.com/liuchaoqi-7/nuv-canvas-agent.git
cd nuv-canvas-agent
npm --prefix canvas-agent install --no-package-lock
npm --prefix canvas-agent run dev
```

For Codex plugin installation and MCP configuration, see [plugins/infinite-canvas/README.md](plugins/infinite-canvas/README.md). For Agent protocol and development details, see [canvas-agent/README.md](canvas-agent/README.md).

## Security

The Agent listens on loopback by default and protects non-public endpoints with a local bearer token. Do not publish the generated token or commit local Agent configuration. Report security issues through GitHub private vulnerability reporting as described in [SECURITY.md](SECURITY.md).

## License

AGPL-3.0. See [LICENSE](LICENSE).
