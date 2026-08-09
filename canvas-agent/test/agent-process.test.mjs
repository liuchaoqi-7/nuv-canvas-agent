import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const entrypoint = join(packageRoot, "dist", "index.js");

test("parallel MCP processes share one authenticated Canvas Agent bridge", { timeout: 40_000 }, async (t) => {
    const home = mkdtempSync(join(tmpdir(), "canvas-agent-test-"));
    const port = await freePort();
    const env = { ...process.env, HOME: home, USERPROFILE: home, NUV_CANVAS_AGENT_PORT: String(port) };
    const outsideWorkspace = mkdtempSync(join(tmpdir(), "canvas-agent-workspace-"));
    const processes = [startMcp(env), startMcp(env)];
    const aborts = [];
    t.after(async () => {
        aborts.forEach((controller) => controller.abort());
        processes.forEach((child) => child.kill());
        rmSync(home, { recursive: true, force: true });
        rmSync(outsideWorkspace, { recursive: true, force: true });
    });

    const baseURL = `http://127.0.0.1:${port}`;
    await waitForHealth(baseURL);
    const config = JSON.parse(readFileSync(join(home, ".infinite-canvas", "canvas-agent.json"), "utf8"));
    assert.equal(config.url, baseURL);
    assert.ok(config.token);
    assert.equal(processes.map((child) => child.stdoutText()).join(""), "");

    const publicHealth = await fetch(`${baseURL}/health`, { headers: { Origin: "https://public-health.example" } });
    assert.equal(publicHealth.status, 200);
    const normalHealthBody = JSON.stringify({ check: true });
    const oversizedHealthBody = JSON.stringify({ data: "x".repeat(30 * 1024 * 1024) });
    for (const body of [normalHealthBody, oversizedHealthBody]) {
        const foreignOrigin = await fetch(`${baseURL}/health`, { method: "POST", headers: { Origin: "https://foreign.example", "content-type": "application/json", "x-canvas-agent-token": "wrong" }, body });
        assert.equal(foreignOrigin.status, 403);
        const invalidBearer = await fetch(`${baseURL}/health`, { method: "POST", headers: { "content-type": "application/json", "x-canvas-agent-token": "wrong" }, body });
        assert.equal(invalidBearer.status, 401);
    }

    const firstOrigin = await fetch(`${baseURL}/api/health`, { headers: { Origin: "https://canvas.example", "x-canvas-agent-token": config.token } });
    assert.equal(firstOrigin.status, 200);
    assert.equal(firstOrigin.headers.get("access-control-allow-origin"), "https://canvas.example");
    const secondOrigin = await fetch(`${baseURL}/api/health`, { headers: { Origin: "https://other.example", "x-canvas-agent-token": config.token } });
    assert.equal(secondOrigin.status, 403);

    const queryToken = await fetch(`${baseURL}/events?token=${config.token}&clientId=query-token`, { headers: { "x-canvas-agent-protocol-version": "2" } });
    assert.equal(queryToken.status, 401);

    const incompatible = await eventFetch(baseURL, config.token, "wrong", 999);
    assert.equal(incompatible.status, 409);

    const firstAbort = new AbortController();
    aborts.push(firstAbort);
    const first = await eventFetch(baseURL, config.token, "canvas-a", 2, { signal: firstAbort.signal });
    assert.equal(first.status, 200);
    const firstHello = await readHello(first);

    const second = await eventFetch(baseURL, config.token, "canvas-b", 2);
    assert.match(await second.text(), /connection_error/);

    const handoffAbort = new AbortController();
    aborts.push(handoffAbort);
    const handoff = await eventFetch(baseURL, config.token, "canvas-a", 2, { signal: handoffAbort.signal });
    assert.equal(handoff.status, 200);
    const handoffHello = await readHello(handoff);
    assert.notEqual(handoffHello.connectionEpoch, firstHello.connectionEpoch);
    const snapshot = { projectId: "stable-canvas", title: "Stable Canvas", nodes: [], connections: [], groups: [], selectedNodeIds: [], selectedGroupId: null, attachments: [], viewport: { x: 0, y: 0, k: 1 } };
    const missingProtocol = await fetch(`${baseURL}/canvas/state?clientId=canvas-a`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-canvas-agent-token": config.token, "x-canvas-agent-connection-epoch": handoffHello.connectionEpoch },
        body: JSON.stringify(snapshot),
    });
    assert.equal(missingProtocol.status, 409);
    const missingEpoch = await authenticatedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(snapshot) });
    assert.equal(missingEpoch.status, 409);
    const oldEpochState = await authenticatedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...snapshot, projectId: "late-state" }) }, firstHello.connectionEpoch);
    assert.equal(oldEpochState.status, 409);
    const oldEpochResult = await authenticatedFetch(baseURL, config.token, "/canvas/result?clientId=canvas-a", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ requestId: "late-result", result: { ok: true } }) }, firstHello.connectionEpoch);
    assert.equal(oldEpochResult.status, 409);
    assert.match((await oldEpochResult.json()).error, /当前画布连接不匹配/);
    const wrongClient = await authenticatedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-b", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(snapshot) }, handoffHello.connectionEpoch);
    assert.equal(wrongClient.status, 409);
    const missingSequence = await authenticatedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(snapshot) }, handoffHello.connectionEpoch);
    assert.equal(missingSequence.status, 400);
    const malformedState = await authenticatedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", { method: "POST", headers: { "content-type": "application/json", "x-canvas-agent-state-sequence": "1" }, body: "{}" }, handoffHello.connectionEpoch);
    assert.equal(malformedState.status, 400);
    const oversizedBody = JSON.stringify({ ...snapshot, title: "x".repeat(8 * 1024 * 1024) });
    const unauthorizedOversized = await fetch(`${baseURL}/canvas/state?clientId=canvas-a`, { method: "POST", headers: { "content-type": "application/json", "x-canvas-agent-token": "wrong", "x-canvas-agent-protocol-version": "2" }, body: oversizedBody });
    assert.equal(unauthorizedOversized.status, 401);
    const oversizedState = await authenticatedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", { method: "POST", headers: { "content-type": "application/json", "x-canvas-agent-state-sequence": "1" }, body: oversizedBody }, handoffHello.connectionEpoch);
    assert.equal(oversizedState.status, 413);
    await authorizedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", {
        method: "POST",
        headers: { "content-type": "application/json", "x-canvas-agent-state-sequence": "1" },
        body: JSON.stringify(snapshot),
    }, handoffHello.connectionEpoch);
    const newestState = await authorizedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", {
        method: "POST",
        headers: { "content-type": "application/json", "x-canvas-agent-state-sequence": "3" },
        body: JSON.stringify({ ...snapshot, title: "Newest Canvas" }),
    }, handoffHello.connectionEpoch);
    assert.equal((await newestState.json()).updated, true);
    const staleState = await authorizedFetch(baseURL, config.token, "/canvas/state?clientId=canvas-a", {
        method: "POST",
        headers: { "content-type": "application/json", "x-canvas-agent-state-sequence": "2" },
        body: JSON.stringify({ ...snapshot, title: "Stale Canvas" }),
    }, handoffHello.connectionEpoch);
    assert.deepEqual(await staleState.json(), { ok: true, updated: false, canvasId: "stable-canvas" });
    await delay(100);
    const state = await authorizedFetch(baseURL, config.token, "/api/tools", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "canvas_get_state", input: {} }),
    });
    assert.equal((await state.json()).result.projectId, "stable-canvas");
    const stateAfterReorder = await authorizedFetch(baseURL, config.token, "/api/tools", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "canvas_get_state", input: {} }),
    });
    assert.equal((await stateAfterReorder.json()).result.title, "Newest Canvas");

    const workspaceRoot = join(home, ".infinite-canvas", "codex-workspaces");
    mkdirSync(workspaceRoot, { recursive: true });
    symlinkSync(outsideWorkspace, join(workspaceRoot, "escape"));
    const symlinkEscape = await authenticatedFetch(baseURL, config.token, "/agent/codex/workspace?canvasId=escape");
    assert.equal(symlinkEscape.ok, false);
    const invalidAlias = await authenticatedFetch(baseURL, config.token, "/agent/codex/workspace?canvasId=bad%2Fid");
    assert.equal(invalidAlias.ok, false);
    const validId = await authorizedFetch(baseURL, config.token, "/agent/codex/workspace?canvasId=bad-id");
    assert.equal((await validId.json()).workspace.canvasId, "bad-id");

    const stopped = await authorizedFetch(baseURL, config.token, "/api/shutdown", { method: "POST" });
    assert.equal(stopped.status, 200);
});

function startMcp(env) {
    const child = spawn(process.execPath, [entrypoint, "mcp"], { env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    child.stdout.on("data", (chunk) => {
        stdout += chunk;
    });
    child.stdoutText = () => stdout;
    return child;
}

async function authorizedFetch(baseURL, token, path, init = {}, connectionEpoch = "") {
    const response = await authenticatedFetch(baseURL, token, path, init, connectionEpoch);
    assert.equal(response.ok, true, `${path} returned HTTP ${response.status}`);
    return response;
}

function authenticatedFetch(baseURL, token, path, init = {}, connectionEpoch = "") {
    const headers = new Headers(init.headers);
    headers.set("x-canvas-agent-token", token);
    headers.set("x-canvas-agent-protocol-version", "2");
    if (connectionEpoch) headers.set("x-canvas-agent-connection-epoch", connectionEpoch);
    return fetch(`${baseURL}${path}`, { ...init, headers });
}

function eventFetch(baseURL, token, clientId, protocolVersion, init = {}) {
    const headers = new Headers(init.headers);
    headers.set("x-canvas-agent-token", token);
    headers.set("x-canvas-agent-protocol-version", String(protocolVersion));
    return fetch(`${baseURL}/events?clientId=${encodeURIComponent(clientId)}`, { ...init, headers });
}

async function readHello(response) {
    assert.ok(response.body);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
        while (true) {
            const { done, value } = await reader.read();
            buffer += decoder.decode(value, { stream: !done });
            const messages = buffer.split(/\r?\n\r?\n/);
            buffer = messages.pop() || "";
            for (const message of messages) {
                if (!message.startsWith("event: hello")) continue;
                const data = message.split(/\r?\n/).find((line) => line.startsWith("data: "))?.slice(6);
                assert.ok(data);
                const hello = JSON.parse(data);
                assert.ok(hello.connectionEpoch);
                return hello;
            }
            if (done) throw new Error("missing hello event");
        }
    } finally {
        reader.releaseLock();
    }
}

async function waitForHealth(baseURL) {
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
        try {
            const response = await fetch(`${baseURL}/health`);
            if (response.ok) return;
        } catch {}
        await delay(50);
    }
    throw new Error("Canvas Agent did not become healthy");
}

function freePort() {
    return new Promise((resolve, reject) => {
        const server = createServer();
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            const address = server.address();
            server.close((error) => (error ? reject(error) : resolve(address.port)));
        });
    });
}

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
