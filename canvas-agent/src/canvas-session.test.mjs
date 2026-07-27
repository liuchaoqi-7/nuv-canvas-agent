import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const sessionSource = readFileSync(new URL("./canvas-session.ts", import.meta.url), "utf8");
const schemaSource = readFileSync(new URL("./schemas.ts", import.meta.url), "utf8");
const typeSource = readFileSync(new URL("./types.ts", import.meta.url), "utf8");

test("canvas agent no longer exposes config as a canvas node type", () => {
    assert.doesNotMatch(typeSource, /"config"/);
    assert.doesNotMatch(schemaSource, /nodeTypeSchema\s*=\s*z\.enum\([^)]*"config"/s);
});

test("legacy config tool creates generation target nodes instead of config nodes", () => {
    assert.doesNotMatch(sessionSource, /nodeType:\s*"config"/);
    assert.doesNotMatch(sessionSource, /configNodeOp/);
});

test("MCP rejects ambiguous writes when multiple canvas tabs are connected", () => {
    assert.match(sessionSource, /this\.clients\.size > 1/);
    assert.match(sessionSource, /检测到多个已连接画布/);
});

test("Agent turns are bound to the active canvas and tool calls are blocked during canvas handoff", () => {
    assert.match(sessionSource, /requireActiveCanvas\(canvasId: string\)[\s\S]*?while \(this\.canvasTransition\) await this\.canvasTransition/);
    assert.match(sessionSource, /Agent 请求与当前连接画布不匹配/);
    assert.match(sessionSource, /if \(this\.canvasTransition\) throw new Error\("画布正在切换/);
    assert.match(sessionSource, /beginCanvasTransition/);
    assert.match(sessionSource, /Promise\.all\(\[previousTransition, cleanupTransition\]\)/);
});

test("state updates and tool results are bound to the current SSE connection epoch", () => {
    assert.match(sessionSource, /hasActiveClient\(clientId, connectionEpoch/);
    assert.match(sessionSource, /connectionEpoch/);
    assert.match(sessionSource, /item\.connectionEpoch !== client\.connectionEpoch/);
    assert.match(sessionSource, /this\.pending\.set\(requestId, \{ canvasId, clientId, connectionEpoch/);
    assert.match(sessionSource, /rejectPending/);
    assert.match(sessionSource, /sendEvent\(res, "hello", \{[^}]*connectionEpoch/);
    assert.match(sessionSource, /requireActiveCanvasConnection\(canvasId: string, clientId: string, connectionEpoch: string\)/);
    assert.match(sessionSource, /state\.clientId !== clientId \|\| state\.connectionEpoch !== connectionEpoch/);
});

test("successful canvas mutation results update session state before resolving the MCP call", () => {
    assert.match(sessionSource, /type PendingRequest = \{[^}]*canvasId: string[^}]*tool: ToolName/);
    assert.match(schemaSource, /canvasResultSchema = z\.object\(\{ requestId: canvasIdSchema, canvasId: canvasIdSchema/);
    const resolver = sessionSource.match(/resolveResult\(body: unknown[\s\S]*?(?=\n\s*emitAll\()/)?.[0] || "";
    assert.match(resolver, /item\.canvasId !== parsed\.data\.canvasId/);
    assert.match(resolver, /item\.tool === "canvas_apply_ops"/);
    assert.match(resolver, /canvasSnapshotSchema\.safeParse\(parsed\.data\.result\)/);
    assert.ok(resolver.indexOf("this.canvasState =") < resolver.indexOf("this.pending.delete"));
    assert.ok(resolver.indexOf("this.pending.delete") < resolver.indexOf("item.resolve"));
});

test("tool calls carry the authoritative canvas id captured by their pending request", () => {
    assert.match(sessionSource, /sendEvent\(client\.response, "tool_call", \{ requestId, canvasId, name, input \}\)/);
    assert.match(sessionSource, /this\.pending\.set\(requestId, \{ canvasId, clientId, connectionEpoch/);
});

test("canvas state has structural, collection, and serialized size limits", () => {
    assert.match(schemaSource, /canvasSnapshotSchema/);
    assert.match(schemaSource, /\.max\(10_000\)/);
    assert.match(sessionSource, /MAX_CANVAS_STATE_BYTES/);
    assert.match(sessionSource, /raw = JSON\.stringify\(body\)/);
    assert.match(sessionSource, /Buffer\.byteLength\(raw, "utf8"\)/);
});

test("Agent Turn attachments use strict bounded schemas instead of HTTP type assertions", () => {
    assert.match(schemaSource, /agentAttachmentsSchema = z\.array\(agentAttachmentSchema\)\.max\(6\)/);
    assert.match(schemaSource, /parseAgentImageDataURL/);
    assert.match(schemaSource, /image\\\/\(\?:gif\|jpeg\|png\|webp\)/);
});

test("run generation infers mode from the target node", () => {
    assert.match(sessionSource, /nodeGenerationMode\(target\)/);
    assert.doesNotMatch(sessionSource, /runGenerationOp\(data\.nodeId, generationMode\(data\.mode\)/);
});

test("canvas operations validate node references before reporting success", () => {
    assert.match(sessionSource, /validateCanvasOps\(input\.ops, this\.canvasState\)/);
    assert.match(sessionSource, /画布操作引用了不存在的节点/);
});

test("canvas agent exposes Group, attachment placement, and Group run tools", () => {
    for (const name of ["canvas_create_group", "canvas_update_group", "canvas_delete_group", "canvas_run_group", "canvas_place_attachment"]) {
        assert.match(schemaSource, new RegExp(`"${name}"`));
        assert.match(sessionSource, new RegExp(`tool === "${name}"`));
    }
    assert.match(schemaSource, /groups:\s*z\.array\(canvasGroupSchema\)/);
    assert.match(schemaSource, /selectedGroupId:\s*canvasIdSchema\.nullable\(\)/);
    assert.match(schemaSource, /attachments:\s*z\.array\(canvasAttachmentSchema\)/);
    assert.match(typeSource, /AgentAttachment = \{ id: string;[^}]*kind: CanvasMediaKind/);
});

test("new canvas operations use strict schemas", () => {
    for (const type of ["create_group", "update_group", "delete_group", "run_group", "place_attachment"]) {
        const declaration = schemaSource.match(new RegExp(`z\\.object\\(\\{ type: z\\.literal\\("${type}"\\)[^\n]+`))?.[0] || "";
        assert.match(declaration, /\.strict\(\)/);
    }
});

test("canvas operation validation protects graph integrity across a batch", () => {
    assert.match(sessionSource, /不能连接节点自身/);
    assert.match(sessionSource, /画布连线 ID 已存在/);
    assert.match(sessionSource, /画布节点之间的连线已存在/);
    assert.match(sessionSource, /不能形成循环依赖/);
    assert.match(sessionSource, /deleteNodesByType/);
});

test("node patches cannot mutate identity or type", () => {
    const declaration = schemaSource.match(/const nodePatchSchema = .*$/m)?.[0] || "";
    assert.match(declaration, /\.strict\(\)/);
    assert.doesNotMatch(declaration, /id:\s*z\.string/);
    assert.doesNotMatch(declaration, /type:\s*nodeTypeSchema/);
});
