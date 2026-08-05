import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const mcpSource = readFileSync(new URL("./mcp-server.ts", import.meta.url), "utf8");
const repairSource = readFileSync(new URL("./repair.ts", import.meta.url), "utf8");
const httpSource = readFileSync(new URL("./http-server.ts", import.meta.url), "utf8");
const agentSource = readFileSync(new URL("./agents.ts", import.meta.url), "utf8");
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const packageVersion = packageJson.version;
const publishWorkflow = readFileSync(join(root, "..", ".github", "workflows", "publish-canvas-agent.yml"), "utf8");
const pluginRoot = join(root, "..", "plugins", "infinite-canvas");
const agentReadme = readFileSync(join(root, "README.md"), "utf8");
const pluginReadme = readFileSync(join(pluginRoot, "README.md"), "utf8");
const openCanvasSkill = readFileSync(join(pluginRoot, "skills", "open-canvas", "SKILL.md"), "utf8");

test("mcp startup ensures the local canvas bridge before stdio tools are registered", () => {
    assert.match(mcpSource, /await ensureCanvasAgentServer\(\)/);
    assert.match(mcpSource, /spawn\(process\.execPath/);
});

test("the automatically started bridge is an independent silent singleton", () => {
    assert.match(mcpSource, /detached: true/);
    assert.match(mcpSource, /stdio: "ignore"/);
    assert.doesNotMatch(mcpSource, /process\.stdin\.once\("end"/);
});

test("health responses identify an exact NUV Canvas Agent protocol", () => {
    assert.match(httpSource, /service: CANVAS_AGENT_SERVICE/);
    assert.match(httpSource, /protocolVersion: CANVAS_AGENT_PROTOCOL_VERSION/);
    assert.match(mcpSource, /body\.protocolVersion === CANVAS_AGENT_PROTOCOL_VERSION/);
    assert.match(mcpSource, /body\.version === VERSION/);
    assert.match(mcpSource, /"x-canvas-agent-token": config\.token/);
    assert.doesNotMatch(mcpSource, /typeof body\.hasCanvas === "boolean"/);
});

test("only an authenticated old Canvas Agent can be replaced", () => {
    assert.match(mcpSource, /return body\.protocolVersion === CANVAS_AGENT_PROTOCOL_VERSION && body\.version === VERSION \? "compatible" : "replaceable"/);
    assert.match(mcpSource, /fetch\(`\$\{config\.url\}\/api\/health`[\s\S]*"x-canvas-agent-token": config\.token/);
    assert.match(mcpSource, /fetch\(`\$\{config\.url\}\/api\/shutdown`[\s\S]*"x-canvas-agent-token": config\.token/);
    assert.match(mcpSource, /if \(probe === "occupied"\) throw incompatibleAgentError/);
});

test("Origin repair is limited, preserves local identity, and restarts the authenticated Agent", () => {
    assert.match(repairSource, /hostname === "nuvhub\.vip"/);
    assert.match(repairSource, /\.nuvhub\\\.vip/);
    assert.match(repairSource, /\["localhost", "127\.0\.0\.1", "\[::1\]"\]/);
    assert.match(repairSource, /config\.origins = \[origin\]/);
    assert.doesNotMatch(repairSource, /config\.token\s*=/);
    assert.doesNotMatch(repairSource, /config\.canvases\s*=/);
    assert.match(repairSource, /await restartCanvasAgentServer\(config\)/);
});

test("a non-JSON health response is treated as an occupied port", () => {
    assert.match(mcpSource, /catch \{\s*return "occupied";\s*\}/);
});

test("the browser bridge uses header authentication and an exact protocol header", () => {
    assert.match(httpSource, /x-canvas-agent-token/);
    assert.match(httpSource, /x-canvas-agent-protocol-version/);
    assert.doesNotMatch(httpSource, /searchParams\.get\("token"\)/);
});

test("the first authenticated Origin is the only Origin automatically bound", () => {
    assert.match(httpSource, /config\.origins\.length === 0/);
    assert.doesNotMatch(httpSource, /!config\.origins\.includes\(origin\)[\s\S]{0,120}config\.origins\.push/);
});

test("state and result routes enforce protocol and current client ownership", () => {
    const routes = httpSource.match(/app\.post\("\/canvas\/state"[\s\S]*?app\.post\("\/api\/tools"/)?.[0] || "";
    assert.match(routes, /protocolVersion\(req\) !== CANVAS_AGENT_PROTOCOL_VERSION/g);
    assert.match(routes, /const epoch = connectionEpoch\(req\)/g);
    assert.match(routes, /session\.hasActiveClient\(clientId, epoch\)/g);
    assert.match(routes, /session\.updateState\(req\.body, clientId, epoch, stateSequence\(req\)\)/);
    assert.match(routes, /session\.resolveResult\(req\.body, clientId, epoch, stateSequence\(req\)\)/);
});

test("CORS and bearer authentication run before bounded JSON parsing", () => {
    const setup = httpSource.match(/const app = express\(\);[\s\S]*?app\.get\("\/health"/)?.[0] || "";
    assert.ok(setup.indexOf("setCors") < setup.indexOf("express.json"));
    assert.ok(setup.indexOf("validToken") < setup.indexOf("express.json"));
    assert.match(setup, /\["\/canvas\/state", "\/canvas\/result"\][\s\S]*express\.json\(\{ limit: MAX_CANVAS_STATE_BYTES \}\)/);
    assert.match(httpSource, /error\.type === "entity\.too\.large"[\s\S]*413/);
});

test("only GET health bypasses Origin binding and bearer authentication", () => {
    assert.match(httpSource, /req\.method === "GET" && url\.pathname === "\/health"/g);
    assert.doesNotMatch(httpSource, /url\.pathname === "\/health" \|\| validToken/);
});

test("the connection epoch and state sequence are enforced and allowed by CORS", () => {
    assert.match(httpSource, /x-canvas-agent-connection-epoch/);
    assert.match(httpSource, /function connectionEpoch\(req: Request\)/);
    assert.match(httpSource, /x-canvas-agent-state-sequence/);
    assert.match(httpSource, /function stateSequence\(req: Request\)/);
});

test("the plugin pins its MCP command and manifest to this Canvas Agent release", () => {
    const mcp = JSON.parse(readFileSync(join(pluginRoot, ".mcp.json"), "utf8"));
    const manifest = JSON.parse(readFileSync(join(pluginRoot, ".codex-plugin", "plugin.json"), "utf8"));

    assert.deepEqual(mcp.mcpServers["infinite-canvas"].args, ["-y", `${packageJson.name}@${packageVersion}`, "mcp"]);
    assert.match(manifest.version, new RegExp(`^${packageVersion.replaceAll(".", "\\.")}\\+codex\\.`));
});

test("the default plugin flow reuses the current canvas or asks the user to choose", () => {
    assert.match(openCanvasSkill, /先调用 `canvas_get_state`/);
    assert.match(openCanvasSkill, /mode=choose/);
    assert.match(openCanvasSkill, new RegExp(`${packageJson.name}@${packageVersion.replaceAll(".", "\\.")} repair --origin`));
    assert.doesNotMatch(openCanvasSkill, /默认打开新建本地画布/);
});

test("the default package test and publish workflow cover all Agent tests before publishing", () => {
    assert.match(packageJson.scripts.test, /build/);
    assert.match(packageJson.scripts.test, /src\/\*\.test\.mjs/);
    assert.match(packageJson.scripts.test, /test\/\*\.test\.mjs/);
    const testStep = publishWorkflow.indexOf("name: Test");
    const publishStep = publishWorkflow.indexOf("name: Publish to npm");
    assert.ok(testStep > 0 && testStep < publishStep);
    assert.match(publishWorkflow.slice(testStep, publishStep), /run: bun run test/);
});

test("repository start cannot execute a stale ignored Agent build", () => {
    assert.match(packageJson.scripts.start, /^npm run build && node dist\/index\.js$/);
});

test("Canvas Agent MCP never injects default tool approval", () => {
    assert.doesNotMatch(agentSource, /default_tools_approval_mode/);
    assert.match(agentReadme, /不要为这个 MCP 配置默认自动批准/);
});

test("Codex turns are queued, cancellable, and bound to the currently connected canvas", () => {
    assert.match(httpSource, /requireAgentCanvasConnection\(req, session, canvasId\)/);
    assert.match(httpSource, /x-canvas-agent-client-id/);
    assert.match(httpSource, /x-canvas-agent-connection-epoch/);
    assert.match(httpSource, /\/agent\/codex\/turn\/:turnId\/cancel/);
    assert.match(httpSource, /deadlineAt: turn\.deadlineAt/);
    assert.match(agentSource, /cancelCanvasAndWait/);
    assert.match(agentSource, /canvasId: context\.canvasId, turnId: context\.turnId/);
});

test("Codex thread operations are serialized per canvas and stale new threads are cleaned up", () => {
    assert.match(httpSource, /new AgentThreadOperationQueue\(\)/);
    assert.match(httpSource, /threadOperations\.run\(canvasId/);
    assert.match(httpSource, /await requireAgentCanvasConnection\(req, session, canvasId\)/);
    assert.match(httpSource, /cleanupCreatedThread\(config, emit/);
    assert.match(httpSource, /archiveCodexThread\(emit, canvasId, threadId, workspacePath\)/);
    assert.match(agentSource, /resumeCodexThread\([^)]*guard\?[\s\S]*?await guard\?\.\(\);[\s\S]*?resumeThread/);
    assert.match(agentSource, /archiveCodexThread\([^)]*guard\?[\s\S]*?await guard\?\.\(\);[\s\S]*?archiveThread/);
});

test("Codex startup is single-flight and diagnostics do not broadcast raw app-server payloads", () => {
    assert.match(agentSource, /codexAppStarting \|\|= CodexAppClient\.start\(emit\)/);
    assert.match(agentSource, /client\.request\("initialize"[\s\S]*15000/);
    assert.match(agentSource, /private request\(method: string, params: unknown, timeoutMs = 30000\)/);
    assert.match(agentSource, /abortable\(ensureCodexThread\(app, options\), signal\)/);
    assert.match(agentSource, /if \(!signal\.aborted\) \{\s*await this\.terminate\(\)/);
    assert.doesNotMatch(agentSource, /child\.stderr\?\.on\("data", \(chunk\) => emit/);
    assert.doesNotMatch(agentSource, /type: "server\.request", method, params:/);
    assert.match(agentSource, /原始内容未广播/);
});

test("temporary image attachments use a private random directory and private files", () => {
    assert.match(agentSource, /fs\.mkdtemp\(path\.join\(os\.tmpdir\(\), "infinite-canvas-"\)\)/);
    assert.match(agentSource, /randomUUID\(\)/);
    assert.match(agentSource, /mode: 0o600/);
    assert.match(agentSource, /fs\.rm\(staged\.directory, \{ recursive: true, force: true \}\)/);
});

test("public plugin docs keep credentials in headers and recover old Agents by PID", () => {
    for (const document of [agentReadme, pluginReadme]) {
        assert.match(document, /长期 connection bearer/);
        assert.match(document, /fragment/);
        assert.match(document, /x-canvas-agent-token/);
        assert.doesNotMatch(document, /\?token=/);
    }
    assert.match(pluginReadme, /lsof/);
    assert.match(pluginReadme, /kill <PID>/);
    assert.doesNotMatch(pluginReadme, /canvas-agent stop/);
    assert.doesNotMatch(openCanvasSkill, /[?&]agentToken=/);
    assert.match(openCanvasSkill, /#agentToken=/);
    assert.doesNotMatch(openCanvasSkill, /一次性 token/);
});
