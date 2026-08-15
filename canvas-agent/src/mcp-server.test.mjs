import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const mcpSource = readFileSync(new URL("./mcp-server.ts", import.meta.url), "utf8");
const repairSource = readFileSync(new URL("./repair.ts", import.meta.url), "utf8");
const doctorSource = readFileSync(new URL("./doctor.ts", import.meta.url), "utf8");
const localPortSource = readFileSync(new URL("./local-port.ts", import.meta.url), "utf8");
const httpSource = readFileSync(new URL("./http-server.ts", import.meta.url), "utf8");
const agentSource = readFileSync(new URL("./agents.ts", import.meta.url), "utf8");
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const packageVersion = packageJson.version;
const publishWorkflow = readFileSync(join(root, "..", ".github", "workflows", "publish-canvas-agent.yml"), "utf8");
const marketplace = JSON.parse(readFileSync(join(root, "..", ".codex-plugin", "marketplace.json"), "utf8"));
const pluginRoot = join(root, "..", "plugins", "infinite-canvas");
const agentReadme = readFileSync(join(root, "README.md"), "utf8");
const pluginReadme = readFileSync(join(pluginRoot, "README.md"), "utf8");
const canvasSkill = readFileSync(join(pluginRoot, "skills", "canvas", "SKILL.md"), "utf8");
const openCanvasSkill = readFileSync(join(pluginRoot, "skills", "open-canvas", "SKILL.md"), "utf8");

test("mcp startup ensures the local canvas bridge before stdio tools are registered", () => {
    assert.match(mcpSource, /await ensureCanvasAgentServer\(\)/);
    assert.match(mcpSource, /spawn\(process\.execPath/);
});

test("the automatically started bridge is an independent silent singleton", () => {
    assert.match(mcpSource, /detached: true/);
    assert.match(mcpSource, /stdio: "ignore"/);
    assert.match(mcpSource, /delete env\.PORT/);
    assert.doesNotMatch(httpSource, /process\.env\.PORT/);
    assert.doesNotMatch(mcpSource, /process\.stdin\.once\("end"/);
});

test("bridge startup waits for a bounded window and reports early exits or occupied ports", () => {
    assert.match(mcpSource, /CANVAS_AGENT_START_TIMEOUT_MS = 30_000/);
    assert.match(mcpSource, /CANVAS_AGENT_PEER_START_GRACE_MS = 5_000/);
    assert.match(mcpSource, /started\.exited/);
    assert.match(mcpSource, /peerProbe === "compatible"/);
    assert.match(mcpSource, /子进程提前退出/);
    assert.match(mcpSource, /isLoopbackPortListening/);
    assert.match(mcpSource, /terminateStartedCanvasAgent[\s\S]*started\.child\.kill\(\)[\s\S]*started\.exited[\s\S]*SIGKILL/);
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

test("repair limits Origins, accepts an explicit port, and preserves local identity", () => {
    assert.match(repairSource, /hostname === "nuvhub\.vip"/);
    assert.match(repairSource, /\.nuvhub\\\.vip/);
    assert.match(repairSource, /\["localhost", "127\.0\.0\.1", "\[::1\]"\]/);
    assert.match(repairSource, /--origin <NUV Canvas origin>.*--port <1-65535>/);
    assert.match(repairSource, /parseCanvasAgentPort\(value\)/);
    assert.match(repairSource, /`\$\{url\.protocol\}\/\/\$\{url\.hostname\}:\$\{port\}`/);
    assert.match(repairSource, /const nextConfig = \{ \.\.\.config \}/);
    assert.match(repairSource, /nextConfig\.origins = \[origin!\]/);
    assert.match(repairSource, /nextConfig\.url = nextUrl/);
    assert.doesNotMatch(repairSource, /config\.token\s*=/);
    assert.doesNotMatch(repairSource, /config\.canvases\s*=/);
    assert.match(repairSource, /await reconfigureCanvasAgentServer\(config, nextConfig\)/);
    assert.match(agentReadme, new RegExp(`## ${packageVersion.replaceAll(".", "\\.")}[\\s\\S]*repair[\\s\\S]*--port <1-65535>`));
});

test("port repair checks the destination before saving and only stops authenticated Agents", () => {
    const relocation = mcpSource.match(/export async function reconfigureCanvasAgentServer[\s\S]*?\n}\n\nasync function waitForCanvasAgent/)?.[0] || "";
    assert.ok(relocation.indexOf("probeCanvasAgent(nextConfig)") < relocation.indexOf("stopCanvasAgentProcess(currentConfig)"));
    assert.ok(relocation.indexOf("stopCanvasAgentProcess(currentConfig)") < relocation.indexOf("saveConfig(nextConfig)"));
    assert.match(relocation, /!moving && currentProbe === "occupied"[\s\S]*throw incompatibleAgentError/);
    assert.match(relocation, /currentProbe === "compatible" \|\| currentProbe === "replaceable"/);
    assert.match(relocation, /restoreCanvasAgentServer/);
    assert.match(mcpSource, /nextProbe === "compatible" \|\| nextProbe === "replaceable"/);
});

test("doctor distinguishes a closed port from an unknown bounded TCP listener", () => {
    assert.match(doctorSource, /await isLoopbackPortListening\(url\)/);
    assert.match(doctorSource, /端口存在监听进程[\s\S]*按未知占用处理且不会自动停止/);
    assert.match(doctorSource, /portListening: false/);
    assert.match(localPortSource, /socket\.setTimeout\(timeoutMs/);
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

test("the default plugin uses the remote NUV OAuth MCP independently from the local npm Agent", () => {
    const mcp = JSON.parse(readFileSync(join(pluginRoot, ".mcp.json"), "utf8"));
    const manifest = JSON.parse(readFileSync(join(pluginRoot, ".codex-plugin", "plugin.json"), "utf8"));
    const remote = mcp.mcpServers["infinite-canvas"];

    assert.deepEqual(remote, {
        type: "http",
        url: "https://nuvhub.vip/mcp",
        scopes: ["canvas:read", "canvas:write", "canvas:run"],
        oauth: { client_id: "nuv-codex-public" },
    });
    assert.doesNotMatch(JSON.stringify(remote), /command|args|env|npx|nuv-canvas-agent/);
    assert.match(manifest.version, /^0\.3\.3\+codex\.\d{14}$/);
    assert.match(manifest.description, /remote OAuth MCP/);
    assert.doesNotMatch(manifest.description, /local Canvas Agent/i);
    assert.equal(manifest.interface.displayName, "NUV Studio");
    assert.equal(marketplace.interface.displayName, "NUV Studio");
});

test("the remote plugin recovery removes stale local MCP and restores a Git marketplace", () => {
    for (const text of [agentReadme, pluginReadme, canvasSkill, openCanvasSkill]) {
        assert.match(text, /codex mcp remove infinite-canvas/);
        assert.match(text, /codex plugin marketplace remove nuv-canvas-agent/);
        assert.match(text, /https:\/\/github\.com\/liuchaoqi-7\/nuv-canvas-agent\.git/);
        assert.match(text, /streamable_http/);
        assert.match(text, /https:\/\/nuvhub\.vip\/mcp/);
        assert.match(text, /完全退出/);
    }
});

test("the local Codex bridge never shadows the remote plugin service name", () => {
    assert.match(httpSource, /codex mcp add infinite-canvas-local -- npx -y nuv-canvas-agent@\$\{VERSION\} mcp/);
    assert.match(agentReadme, new RegExp(`codex mcp add infinite-canvas-local -- npx -y ${packageJson.name}@${packageVersion.replaceAll(".", "\\.")} mcp`));
    assert.doesNotMatch(httpSource, /codex mcp add infinite-canvas --/);
    assert.doesNotMatch(agentReadme, /codex mcp add infinite-canvas --/);
    assert.doesNotMatch(pluginReadme, /codex mcp add infinite-canvas --/);
});

test("the remote plugin explicitly lists, selects or creates, and passes one selection token to every operation", () => {
    for (const skill of [canvasSkill, openCanvasSkill]) {
        for (const tool of ["canvas_list", "canvas_select", "canvas_create", "canvas_get_state", "canvas_apply_ops"]) assert.match(skill, new RegExp(`\\b${tool}\\b`));
        assert.match(skill, /selectionToken/);
        assert.match(skill, /明确/);
        assert.match(skill, /绝不自动|绝不能.*自动|绝不能把新建作为默认回退/);
    }
    assert.ok(openCanvasSkill.indexOf("canvas_list") < openCanvasSkill.indexOf("canvas_select"));
    assert.ok(openCanvasSkill.indexOf("canvas_select") < openCanvasSkill.indexOf("canvas_get_state"));
    for (const tool of [
        "canvas_set_viewport",
        "canvas_media_upload_prepare",
        "canvas_media_upload_parts",
        "canvas_media_upload_status",
        "canvas_media_upload_complete",
        "canvas_media_upload_abort",
        "canvas_media_place",
        "canvas_list_generation_models",
        "canvas_quote_generation",
        "canvas_generate",
    ]) assert.match(canvasSkill, new RegExp(`\\b${tool}\\b`));
    assert.match(canvasSkill, /后续每次读取、修改、视口、上传、放置、估价和生成调用都必须显式传入/);
    assert.doesNotMatch(openCanvasSkill, /npx|node --version|Local URL|agentUrl|agentToken|localhost|127\.0\.0\.1|mode=choose|mode=new/);
});

test("the default package test and publish workflow cover all Agent tests before publishing", () => {
    assert.match(packageJson.scripts.test, /build/);
    assert.match(packageJson.scripts.test, /src\/\*\.test\.mjs/);
    assert.match(packageJson.scripts.test, /test\/\*\.test\.mjs/);
    const testStep = publishWorkflow.indexOf("name: Test");
    const publishStep = publishWorkflow.indexOf("name: Publish to npm");
    assert.ok(testStep > 0 && testStep < publishStep);
    assert.match(publishWorkflow.slice(testStep, publishStep), /run: bun run test/);
    assert.match(publishWorkflow, /already_published=true/);
    assert.match(publishWorkflow.slice(publishStep), /if: steps\.package\.outputs\.already_published != 'true'/);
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
    assert.match(agentSource, /startup_timeout_sec: 45/);
});

test("temporary image attachments use a private random directory and private files", () => {
    assert.match(agentSource, /fs\.mkdtemp\(path\.join\(os\.tmpdir\(\), "infinite-canvas-"\)\)/);
    assert.match(agentSource, /randomUUID\(\)/);
    assert.match(agentSource, /mode: 0o600/);
    assert.match(agentSource, /fs\.rm\(staged\.directory, \{ recursive: true, force: true \}\)/);
});

test("the remote plugin exposes no local credentials while documenting the pinned local compatibility mode", () => {
    assert.match(agentReadme, /长期 connection bearer/);
    assert.match(agentReadme, /fragment/);
    assert.match(agentReadme, /x-canvas-agent-token/);
    assert.doesNotMatch(agentReadme, /\?token=/);
    assert.doesNotMatch(pluginReadme, /长期 connection bearer|x-canvas-agent-token|#agentToken=|Local URL|Connect token/);
    assert.match(pluginReadme, new RegExp(`codex mcp add infinite-canvas-local -- npx -y ${packageJson.name}@${packageVersion.replaceAll(".", "\\.")} mcp`));
    assert.match(pluginReadme, /默认始终使用远程 `infinite-canvas`/);
    assert.doesNotMatch(openCanvasSkill, /x-canvas-agent-token|#agentToken=|Local URL|Connect token/);
});
