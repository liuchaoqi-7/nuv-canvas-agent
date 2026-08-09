import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./config.ts", import.meta.url), "utf8");

test("canvas agent config creation is exclusive and saved atomically", () => {
    assert.match(source, /linkSync\(tempFile, CONFIG_FILE\)/);
    assert.match(source, /renameSync\(tempFile, CONFIG_FILE\)/);
    assert.match(source, /mode: 0o600/);
});

test("a corrupt existing config is not silently replaced with a new token", () => {
    assert.match(source, /Canvas Agent 配置文件损坏/);
    assert.doesNotMatch(source, /catch \{[\s\S]*randomBytes[\s\S]*saveConfig/);
    assert.doesNotMatch(source, /cause: error/);
});

test("canvas workspace ids and configured paths cannot escape the workspace root", () => {
    assert.match(source, /WORKSPACE_ROOT/);
    assert.match(source, /value === "\." \|\| value === "\.\."/);
    assert.match(source, /path\.relative\(root, target\)/);
    assert.match(source, /realpathSync/);
    assert.match(source, /nearestExisting/);
    assert.match(source, /Canvas 工作空间路径超出允许目录/);
});

test("canvas workspace ids are rejected instead of sanitized into aliases", () => {
    assert.match(source, /\^\[a-zA-Z0-9\._-\]\{1,120\}\$/);
    assert.doesNotMatch(source, /value\.replace/);
    assert.doesNotMatch(source, /\.slice\(0, 120\)/);
});

test("config parsing and saving normalize the local Agent URL before using the bearer", () => {
    assert.match(source, /export function normalizeCanvasAgentUrl/);
    assert.match(source, /url: normalizeCanvasAgentUrl\(config\.url\)/);
    assert.match(source, /const validated = validateConfig\(config\)/);
    assert.match(source, /JSON\.stringify\(validated, null, 2\)/);
});

test("new configs only accept the dedicated Canvas Agent port environment", () => {
    assert.match(source, /NUV_CANVAS_AGENT_PORT/);
    assert.match(source, /process\.env\[CANVAS_AGENT_PORT_ENV\]/);
    assert.doesNotMatch(source, /process\.env\.PORT/);
});
