import assert from "node:assert/strict";
import test from "node:test";

import { AgentThreadOperationQueue, AgentTurnQueue } from "../dist/turn-queue.js";

test("turns are serialized per canvas and thread but independent queues can progress", async () => {
    const queue = new AgentTurnQueue();
    const events = [];
    let releaseFirst;
    const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
    const first = queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => { events.push("first-start"); await firstGate; events.push("first-end"); } });
    const second = queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => { events.push("second"); } });
    const parallel = queue.schedule({ canvasId: "canvas-b", threadId: "thread-a", deadlineMs: 1000, run: async () => { events.push("parallel"); } });
    await parallel.completion;
    assert.deepEqual(events, ["first-start", "parallel"]);
    releaseFirst();
    await Promise.all([first.completion, second.completion]);
    assert.deepEqual(events, ["first-start", "parallel", "first-end", "second"]);
});

test("queued turns can be cancelled only by their canvas and deadline aborts active work", async () => {
    const queue = new AgentTurnQueue();
    const queued = queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => {} });
    assert.equal(queue.cancel(queued.turnId, "canvas-b"), false);
    assert.equal(queue.cancel(queued.turnId, "canvas-a", "thread-a"), true);
    await assert.rejects(queued.completion, /取消/);

    const hold = setTimeout(() => {}, 100);
    const expired = queue.schedule({ canvasId: "canvas-a", threadId: "thread-b", deadlineMs: 10, run: (signal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })) });
    await assert.rejects(expired.completion, /超时/);
    clearTimeout(hold);
});

test("canvas cancellation is reported immediately while the switch barrier waits for active cleanup", async () => {
    const queue = new AgentTurnQueue();
    let release;
    let reportStarted;
    const gate = new Promise((resolve) => { release = resolve; });
    const started = new Promise((resolve) => { reportStarted = resolve; });
    const turn = queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => { reportStarted(); await gate; } });
    await started;
    let barrierFinished = false;
    const barrier = queue.cancelCanvasAndWait("canvas-a", "画布已切换").then(() => { barrierFinished = true; });
    await assert.rejects(turn.completion, /切换/);
    assert.equal(barrierFinished, false);
    release();
    await barrier;
    assert.equal(barrierFinished, true);
});

test("a thread barrier rejects new turns until archival work finishes", async () => {
    const queue = new AgentTurnQueue();
    let releaseTurn;
    let releaseArchive;
    const turnGate = new Promise((resolve) => { releaseTurn = resolve; });
    const archiveGate = new Promise((resolve) => { releaseArchive = resolve; });
    const turn = queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => { await turnGate; } });
    await Promise.resolve();
    const archive = queue.withThreadBarrier("canvas-a", "thread-a", "Agent 会话已关闭", async () => archiveGate);
    await assert.rejects(turn.completion, /关闭/);
    assert.throws(() => queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => {} }), /正在关闭/);
    releaseTurn();
    await Promise.resolve();
    assert.throws(() => queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => {} }), /正在关闭/);
    releaseArchive();
    await archive;
    const next = queue.schedule({ canvasId: "canvas-a", threadId: "thread-a", deadlineMs: 1000, run: async () => {} });
    await next.completion;
});

test("thread mutations are ordered per canvas without blocking another canvas", async () => {
    const queue = new AgentThreadOperationQueue();
    const events = [];
    let releaseFirst;
    const firstGate = new Promise((resolve) => { releaseFirst = resolve; });
    const first = queue.run("canvas-a", async () => { events.push("first-start"); await firstGate; events.push("first-end"); return "first"; });
    const second = queue.run("canvas-a", async () => { events.push("second"); return "second"; });
    const parallel = queue.run("canvas-b", async () => { events.push("parallel"); return "parallel"; });
    assert.equal(await parallel, "parallel");
    assert.deepEqual(events, ["first-start", "parallel"]);
    releaseFirst();
    assert.deepEqual(await Promise.all([first, second]), ["first", "second"]);
    assert.deepEqual(events, ["first-start", "parallel", "first-end", "second"]);
});

test("a failed thread mutation does not poison the next operation", async () => {
    const queue = new AgentThreadOperationQueue();
    await assert.rejects(queue.run("canvas-a", async () => { throw new Error("failed"); }), /failed/);
    assert.equal(await queue.run("canvas-a", async () => "recovered"), "recovered");
});
