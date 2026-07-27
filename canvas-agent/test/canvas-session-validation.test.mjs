import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";

import { CanvasSession, MAX_CANVAS_STATE_BYTES, validateCanvasOps } from "../dist/canvas-session.js";

function canvasState() {
    return {
        nodes: [
            { id: "text-1", purpose: "generation", type: "text", position: { x: 0, y: 0 }, width: 240, height: 160 },
            { id: "image-1", purpose: "generation", type: "image", position: { x: 300, y: 0 }, width: 240, height: 160 },
            { id: "video-1", purpose: "generation", type: "video", position: { x: 600, y: 0 }, width: 240, height: 160 },
        ],
        connections: [],
        groups: [
            { id: "group-1", title: "Group 1", nodeIds: ["text-1", "image-1"], childGroupIds: ["group-child"], position: { x: -20, y: -20 }, width: 580, height: 200 },
            { id: "group-child", title: "Child", nodeIds: ["video-1"], parentGroupId: "group-1", position: { x: 580, y: -20 }, width: 280, height: 200 },
        ],
        attachments: [
            { id: "attachment-image", name: "image.png", mimeType: "image/png", kind: "image", size: 1024 },
            { id: "attachment-video", name: "video.mp4", mimeType: "video/mp4", kind: "video", size: 2048 },
        ],
    };
}

test("canvas operation validation rejects self connections and duplicate connection identities", () => {
    assert.throws(() => validateCanvasOps([{ type: "connect_nodes", fromNodeId: "text-1", toNodeId: "text-1" }], canvasState()), /不能连接节点自身/);
    assert.throws(() => validateCanvasOps([{ type: "connect_nodes", id: "edge-1", fromNodeId: "text-1", toNodeId: "image-1" }, { type: "connect_nodes", id: "edge-1", fromNodeId: "text-1", toNodeId: "video-1" }], canvasState()), /画布连线 ID 已存在/);
});

test("canvas operation validation rejects duplicate endpoints and circular dependencies", () => {
    assert.throws(() => validateCanvasOps([{ type: "connect_nodes", fromNodeId: "text-1", toNodeId: "image-1" }, { type: "connect_nodes", fromNodeId: "text-1", toNodeId: "image-1" }], canvasState()), /画布节点之间的连线已存在/);
    assert.throws(() => validateCanvasOps([{ type: "connect_nodes", fromNodeId: "text-1", toNodeId: "image-1" }, { type: "connect_nodes", fromNodeId: "image-1", toNodeId: "video-1" }, { type: "connect_nodes", fromNodeId: "video-1", toNodeId: "text-1" }], canvasState()), /不能形成循环依赖/);
});

test("canvas operation validation rejects any cycle left after the batch", () => {
    const cyclic = { ...canvasState(), connections: [{ id: "edge-1", fromNodeId: "text-1", toNodeId: "image-1" }, { id: "edge-2", fromNodeId: "image-1", toNodeId: "text-1" }] };

    assert.throws(() => validateCanvasOps([{ type: "set_viewport", viewport: { x: 0, y: 0, k: 1 } }], cyclic), /不能形成循环依赖/);
    assert.doesNotThrow(() => validateCanvasOps([{ type: "delete_connections", id: "edge-2" }], cyclic));
});

test("canvas operation validation rejects references after deleting nodes by id or type", () => {
    assert.throws(() => validateCanvasOps([{ type: "delete_node", id: "text-1" }, { type: "update_node", id: "text-1" }], canvasState()), /画布操作引用了不存在的节点/);
    assert.throws(() => validateCanvasOps([{ type: "delete_node", nodeType: "image" }, { type: "connect_nodes", fromNodeId: "text-1", toNodeId: "image-1" }], canvasState()), /画布操作引用了不存在的节点/);
});

test("deleting an absent node type remains a valid no-op", () => {
    assert.doesNotThrow(() => validateCanvasOps([{ type: "delete_node", nodeType: "audio" }], canvasState()));
});

test("Group operations reject unknown Groups and member nodes", () => {
    assert.throws(() => validateCanvasOps([{ type: "create_group", id: "group-2", nodeIds: ["missing-node"] }], canvasState()), /不存在的节点/);
    assert.throws(() => validateCanvasOps([{ type: "update_group", id: "missing-group", title: "missing" }], canvasState()), /不存在的 Group/);
    assert.throws(() => validateCanvasOps([{ type: "run_group", id: "missing-group" }], canvasState()), /不存在的 Group/);
    assert.throws(() => validateCanvasOps([{ type: "delete_group", id: "missing-group" }], canvasState()), /不存在的 Group/);
});

test("deleting a Group removes only its containers and preserves member nodes", () => {
    assert.doesNotThrow(() => validateCanvasOps([{ type: "delete_group", id: "group-1" }, { type: "update_node", id: "text-1", patch: { title: "still here" } }], canvasState()));
    assert.throws(() => validateCanvasOps([{ type: "delete_group", id: "group-1" }, { type: "run_group", id: "group-child" }], canvasState()), /不存在的 Group/);
});

test("attachment placement rejects unknown references and incompatible target media", () => {
    assert.doesNotThrow(() => validateCanvasOps([{ type: "place_attachment", attachmentId: "attachment-image", targetNodeId: "image-1" }], canvasState()));
    assert.doesNotThrow(() => validateCanvasOps([{ type: "place_attachment", attachmentId: "attachment-video", position: { x: 0, y: 0 } }], canvasState()));
    assert.throws(() => validateCanvasOps([{ type: "place_attachment", attachmentId: "missing", targetNodeId: "image-1" }], canvasState()), /不存在的附件/);
    assert.throws(() => validateCanvasOps([{ type: "place_attachment", attachmentId: "attachment-image", targetNodeId: "missing-node" }], canvasState()), /不存在的节点/);
    assert.throws(() => validateCanvasOps([{ type: "place_attachment", attachmentId: "attachment-image", targetNodeId: "video-1" }], canvasState()), /不兼容/);
});

test("resource nodes cannot receive input, run, or use the audio type", () => {
    const state = { ...canvasState(), nodes: [...canvasState().nodes, { id: "resource-text", purpose: "resource", type: "text", position: { x: 900, y: 0 }, width: 240, height: 160 }] };
    assert.throws(() => validateCanvasOps([{ type: "connect_nodes", fromNodeId: "text-1", toNodeId: "resource-text" }], state), /不能接收上游输入/);
    assert.throws(() => validateCanvasOps([{ type: "run_generation", nodeId: "resource-text" }], state), /不能触发生成/);
    assert.throws(() => validateCanvasOps([{ type: "add_node", id: "audio-resource", purpose: "resource", nodeType: "audio" }], state), /音频暂不支持纯资源节点/);
});

test("canvas state accepts only the current SSE client and a bounded snapshot", () => {
    const session = new CanvasSession();
    const owner = new FakeResponse();
    session.openEvents(new URL("http://127.0.0.1/events?clientId=owner"), owner);
    const ownerEpoch = eventData(owner, "hello").connectionEpoch;

    assert.throws(() => session.updateState(snapshot(), "other", ownerEpoch, 1), /当前画布连接不匹配/);
    assert.throws(() => session.updateState(snapshot(), "owner", "wrong-epoch", 1), /当前画布连接不匹配/);
    assert.throws(() => session.updateState(snapshot(), "owner", ownerEpoch, 0), /画布状态顺序号无效/);
    assert.throws(() => session.updateState({}, "owner", ownerEpoch, 1), /画布状态格式不正确/);
    assert.throws(() => session.updateState({ ...snapshot(), title: "x".repeat(MAX_CANVAS_STATE_BYTES) }, "owner", ownerEpoch, 1), /画布状态过大/);
    assert.doesNotThrow(() => session.updateState(snapshot(), "owner", ownerEpoch, 1));
    owner.emit("close");
});

test("canvas state ignores a request that arrives behind a newer sequence", async () => {
    const session = new CanvasSession();
    const owner = new FakeResponse();
    session.openEvents(new URL("http://127.0.0.1/events?clientId=owner"), owner);
    const ownerEpoch = eventData(owner, "hello").connectionEpoch;

    assert.deepEqual(session.updateState({ ...snapshot(), title: "newest" }, "owner", ownerEpoch, 2), { updated: true, canvasId: "canvas-1" });
    assert.deepEqual(session.updateState({ ...snapshot(), title: "stale" }, "owner", ownerEpoch, 1), { updated: false, canvasId: "canvas-1" });
    assert.equal((await session.callTool("canvas_get_state", {})).title, "newest");
    owner.emit("close");
});

test("canvas tool results share state ordering with snapshot posts", async () => {
    const session = new CanvasSession();
    const owner = new FakeResponse();
    session.openEvents(new URL("http://127.0.0.1/events?clientId=owner"), owner);
    const ownerEpoch = eventData(owner, "hello").connectionEpoch;
    session.updateState(snapshot(), "owner", ownerEpoch, 1);

    const accepted = session.callTool("canvas_create_text_node", { text: "accepted" });
    const acceptedRequest = eventData(owner, "tool_call").requestId;
    assert.throws(() => session.resolveResult({ requestId: acceptedRequest, canvasId: "canvas-1", result: { ...snapshot(), title: "accepted" } }, "owner", ownerEpoch), /画布状态顺序号无效/);
    session.resolveResult({ requestId: acceptedRequest, canvasId: "canvas-1", result: { ...snapshot(), title: "accepted" } }, "owner", ownerEpoch, 2);
    await accepted;
    assert.equal((await session.callTool("canvas_get_state", {})).title, "accepted");

    const stale = session.callTool("canvas_create_text_node", { text: "stale" });
    const staleRequest = eventData(owner, "tool_call").requestId;
    session.updateState({ ...snapshot(), title: "newest" }, "owner", ownerEpoch, 4);
    session.resolveResult({ requestId: staleRequest, canvasId: "canvas-1", result: { ...snapshot(), title: "stale" } }, "owner", ownerEpoch, 3);
    await stale;
    assert.equal((await session.callTool("canvas_get_state", {})).title, "newest");
    owner.emit("close");
});

test("replacing or disconnecting an SSE connection rejects its old pending requests", async () => {
    const session = new CanvasSession();
    const owner = new FakeResponse();
    session.openEvents(new URL("http://127.0.0.1/events?clientId=owner"), owner);
    const ownerEpoch = eventData(owner, "hello").connectionEpoch;
    session.updateState(snapshot(), "owner", ownerEpoch, 1);
    const replacedPending = session.callTool("canvas_create_text_node", { text: "replace" });
    const replacedToolCall = eventData(owner, "tool_call");
    const replacedRequestId = replacedToolCall.requestId;
    assert.equal(replacedToolCall.canvasId, "canvas-1");
    const replacement = new FakeResponse();
    session.openEvents(new URL("http://127.0.0.1/events?clientId=owner"), replacement);
    const replacementEpoch = eventData(replacement, "hello").connectionEpoch;
    await assert.rejects(replacedPending, /画布连接已替换/);
    assert.throws(() => session.updateState(snapshot("late-state"), "owner", ownerEpoch, 2), /当前画布连接不匹配/);
    assert.throws(() => session.resolveResult({ requestId: replacedRequestId, canvasId: "canvas-1", result: { ok: true } }, "owner", ownerEpoch), /当前画布连接不匹配/);
    assert.throws(() => session.resolveResult({ requestId: replacedRequestId, canvasId: "canvas-1", result: { ok: true } }, "owner", replacementEpoch), /不存在或已结束/);

    session.updateState(snapshot(), "owner", replacementEpoch, 1);
    const disconnectedPending = session.callTool("canvas_create_text_node", { text: "disconnect" });
    replacement.emit("close");
    await assert.rejects(disconnectedPending, /画布连接已断开/);

    const reconnected = new FakeResponse();
    session.openEvents(new URL("http://127.0.0.1/events?clientId=owner"), reconnected);
    const reconnectedEpoch = eventData(reconnected, "hello").connectionEpoch;
    session.updateState(snapshot("canvas-a"), "owner", reconnectedEpoch, 1);
    const switchedPending = session.callTool("canvas_create_text_node", { text: "switch" });
    const switchedToolCall = eventData(reconnected, "tool_call");
    const switchedRequestId = switchedToolCall.requestId;
    assert.equal(switchedToolCall.canvasId, "canvas-a");
    assert.throws(() => session.resolveResult({ requestId: switchedRequestId, canvasId: "canvas-b", error: "wrong canvas" }, "owner", reconnectedEpoch), /不属于当前画布/);
    session.updateState(snapshot("canvas-b"), "owner", reconnectedEpoch, 2);
    await assert.rejects(switchedPending, /画布已切换/);
    assert.throws(() => session.resolveResult({ requestId: switchedRequestId, canvasId: "canvas-a", result: { ok: true } }, "owner", reconnectedEpoch), /不存在或已结束/);
    reconnected.emit("close");
});

function snapshot(projectId = "canvas-1") {
    return { projectId, title: "", nodes: [], connections: [], groups: [], selectedNodeIds: [], selectedGroupId: null, attachments: [], viewport: { x: 0, y: 0, k: 1 } };
}

class FakeResponse extends EventEmitter {
    chunks = [];

    writeHead() {}

    write(chunk) {
        this.chunks.push(String(chunk));
        return true;
    }

    end() {
        this.emit("close");
    }
}

function eventData(response, type) {
    const event = response.chunks.filter((chunk) => chunk.startsWith(`event: ${type}\n`)).at(-1);
    const data = event?.split("\n").find((line) => line.startsWith("data: "))?.slice(6);
    assert.ok(data, `missing ${type} event`);
    return JSON.parse(data);
}
