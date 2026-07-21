import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { normalizeCanvasAgentUrl } from "../dist/config.js";

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const configModule = pathToFileURL(join(packageRoot, "dist", "config.js")).href;

test("Canvas Agent config URLs require exact HTTP loopback hosts and explicit ports", () => {
    assert.equal(normalizeCanvasAgentUrl("http://127.0.0.1:17371"), "http://127.0.0.1:17371");
    assert.equal(normalizeCanvasAgentUrl("http://localhost:80"), "http://localhost:80");
    assert.equal(normalizeCanvasAgentUrl("http://[::1]:65535"), "http://[::1]:65535");
    for (const value of ["https://127.0.0.1:17371", "http://example.com:17371", "http://127.0.0.1", "http://127.1:17371", "http://2130706433:17371", "http://user@localhost:17371", "http://localhost:17371/path", "http://localhost:17371?query=1", "http://localhost:17371#hash", "http://localhost:0"]) {
        assert.throws(() => normalizeCanvasAgentUrl(value), /本地 Agent 地址/);
    }
});

test("loadConfig rejects a polluted remote URL without echoing its long-term bearer", () => {
    const home = mkdtempSync(join(tmpdir(), "canvas-agent-config-"));
    const configDir = join(home, ".infinite-canvas");
    const token = "long-term-secret-bearer";
    mkdirSync(configDir, { recursive: true });
    writeFileSync(join(configDir, "canvas-agent.json"), JSON.stringify({ url: "https://attacker.example:443", token }));
    try {
        const result = runConfigScript(home, `import { loadConfig } from ${JSON.stringify(configModule)}; loadConfig();`);
        assert.notEqual(result.status, 0);
        assert.doesNotMatch(result.stderr, new RegExp(token));
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

test("saveConfig rejects an invalid URL before writing a bearer to disk", () => {
    const home = mkdtempSync(join(tmpdir(), "canvas-agent-config-"));
    const token = "long-term-secret-bearer";
    try {
        const result = runConfigScript(home, `import { saveConfig } from ${JSON.stringify(configModule)}; saveConfig({ url: "http://attacker.example:17371", token: process.env.TEST_TOKEN });`, { TEST_TOKEN: token });
        assert.notEqual(result.status, 0);
        const configFile = join(home, ".infinite-canvas", "canvas-agent.json");
        assert.throws(() => readFileSync(configFile, "utf8"));
        assert.doesNotMatch(result.stderr, new RegExp(token));
    } finally {
        rmSync(home, { recursive: true, force: true });
    }
});

function runConfigScript(home, script, extraEnv = {}) {
    return spawnSync(process.execPath, ["--input-type=module", "--eval", script], { cwd: packageRoot, env: { ...process.env, HOME: home, USERPROFILE: home, ...extraEnv }, encoding: "utf8" });
}
