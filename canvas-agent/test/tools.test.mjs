import assert from "node:assert/strict";
import test from "node:test";

import { compactCanvasState, compactToolResult, parseToolInput } from "../dist/tools.js";

test("canvas state summaries recursively omit media, base64, and oversized result text", () => {
    const longText = "private-result-".repeat(80);
    const base64 = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(160)]).toString("base64");
    const result = compactCanvasState({
        projectId: "canvas-1",
        nodes: [{
            id: "image-1",
            type: "image",
            title: "结果图",
            position: { x: 0, y: 0 },
            width: 320,
            height: 240,
            metadata: {
                content: "https://media.example.invalid/private-image",
                results: [{ kind: "image", content: "https://media.example.invalid/private-result", nested: { payload: base64, explanation: longText } }, { content: "data:image/png;base64,SECRET" }],
            },
        }],
        connections: [],
        groups: [{ id: "group-1", title: "Group", nodeIds: ["image-1"], position: { x: -20, y: -20 }, width: 360, height: 280 }],
        selectedNodeIds: [],
        selectedGroupId: "group-1",
        attachments: [{ id: "attachment-1", name: "source.png", mimeType: "image/png", kind: "image", size: 1200 }],
        viewport: { x: 0, y: 0, k: 1 },
    });
    const summary = JSON.stringify(result);

    assert.doesNotMatch(summary, /data:image\/png;base64/i);
    assert.doesNotMatch(summary, /private-image|private-result/);
    assert.doesNotMatch(summary, new RegExp(base64));
    assert.doesNotMatch(summary, new RegExp(longText));
    assert.match(summary, /已省略媒体数据/);
    assert.match(summary, /已截断/);
    assert.equal(result.selectedGroupId, "group-1");
    assert.equal(result.attachments[0].id, "attachment-1");
});

test("ordinary text is truncated while tokens, hashes, and named secrets are recursively redacted", () => {
    const compacted = compactToolResult({ values: ["x".repeat(400), "A1b2C3d4".repeat(60), "a".repeat(128), `${"a".repeat(180)}.${"b".repeat(180)}.${"c".repeat(180)}`], nested: { apiToken: "plain-secret", result: { sha256Hash: "abc" } } });

    assert.match(compacted.values[0], /已截断/);
    for (const value of compacted.values.slice(1)) assert.match(value, /已省略敏感数据/);
    assert.equal(compacted.nested.apiToken, "[已省略敏感数据]");
    assert.equal(compacted.nested.result.sha256Hash, "[已省略敏感数据]");
});

test("arbitrary tool results use the same recursive safe summary", () => {
    const compacted = compactToolResult({ nested: { dataUrl: "data:video/mp4;base64,SECRET", text: "x".repeat(400) } });
    const summary = JSON.stringify(compacted);

    assert.doesNotMatch(summary, /data:video\/mp4;base64/i);
    assert.match(summary, /已省略媒体数据/);
    assert.match(summary, /已截断/);
});

test("Group and attachment operation schemas reject unknown fields", () => {
    assert.throws(() => parseToolInput("canvas_apply_ops", { ops: [{ type: "run_group", id: "group-1", unexpected: true }] }));
    assert.throws(() => parseToolInput("canvas_place_attachment", { attachmentId: "attachment-1", unexpected: true }));
});
