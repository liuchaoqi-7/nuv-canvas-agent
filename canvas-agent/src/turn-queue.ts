import crypto from "node:crypto";

export type AgentTurn = {
    turnId: string;
    canvasId: string;
    threadId: string;
    deadlineAt: string;
    completion: Promise<void>;
};

type ScheduledTurn = {
    canvasId: string;
    threadId: string;
    controller: AbortController;
    completion: Promise<void>;
    timer: NodeJS.Timeout;
};

export class AgentTurnQueue {
    private readonly queues = new Map<string, Promise<void>>();
    private readonly turns = new Map<string, ScheduledTurn>();
    private readonly executionsByCanvas = new Map<string, Set<Promise<void>>>();
    private readonly threadBarriers = new Set<string>();

    schedule(input: { canvasId: string; threadId: string; deadlineMs: number; run: (signal: AbortSignal, turnId: string) => Promise<void> }): AgentTurn {
        const key = `${input.canvasId}\u0000${input.threadId}`;
        if (this.threadBarriers.has(key)) throw new Error("Agent 会话正在关闭");
        const turnId = crypto.randomUUID();
        const controller = new AbortController();
        const previous = this.queues.get(key) || Promise.resolve();
        const deadlineAt = Date.now() + input.deadlineMs;
        const timer = setTimeout(() => controller.abort(new Error("Agent Turn 已超时")), Math.max(0, deadlineAt - Date.now()));
        timer.unref();
        const execution = previous.catch(() => undefined).then(async () => {
            if (controller.signal.aborted) return;
            await input.run(controller.signal, turnId);
        });
        const completion = Promise.race([execution, cancelled(controller.signal)]).finally(() => {
            clearTimeout(timer);
            this.turns.delete(turnId);
        });
        const tail = execution.catch(() => undefined);
        const canvasExecutions = this.executionsByCanvas.get(input.canvasId) || new Set<Promise<void>>();
        canvasExecutions.add(tail);
        this.executionsByCanvas.set(input.canvasId, canvasExecutions);
        this.queues.set(key, tail);
        void tail.finally(() => {
            if (this.queues.get(key) === tail) this.queues.delete(key);
            canvasExecutions.delete(tail);
            if (!canvasExecutions.size) this.executionsByCanvas.delete(input.canvasId);
        });
        this.turns.set(turnId, { canvasId: input.canvasId, threadId: input.threadId, controller, completion, timer });
        return { turnId, canvasId: input.canvasId, threadId: input.threadId, deadlineAt: new Date(deadlineAt).toISOString(), completion };
    }

    cancel(turnId: string, canvasId: string, threadId?: string, reason = "Agent Turn 已取消") {
        const turn = this.turns.get(turnId);
        if (!turn || turn.canvasId !== canvasId || (threadId && turn.threadId !== threadId)) return false;
        turn.controller.abort(new Error(reason));
        return true;
    }

    cancelCanvas(canvasId: string, reason: string) {
        let cancelled = 0;
        this.turns.forEach((turn) => {
            if (turn.canvasId !== canvasId || turn.controller.signal.aborted) return;
            turn.controller.abort(new Error(reason));
            cancelled += 1;
        });
        return cancelled;
    }

    cancelThread(canvasId: string, threadId: string, reason: string) {
        let cancelled = 0;
        this.turns.forEach((turn) => {
            if (turn.canvasId !== canvasId || turn.threadId !== threadId || turn.controller.signal.aborted) return;
            turn.controller.abort(new Error(reason));
            cancelled += 1;
        });
        return cancelled;
    }

    async cancelCanvasAndWait(canvasId: string, reason: string) {
        const cancelled = this.cancelCanvas(canvasId, reason);
        while (this.executionsByCanvas.get(canvasId)?.size) await Promise.all([...this.executionsByCanvas.get(canvasId)!]);
        return cancelled;
    }

    async cancelThreadAndWait(canvasId: string, threadId: string, reason: string) {
        const cancelled = this.cancelThread(canvasId, threadId, reason);
        await this.queues.get(`${canvasId}\u0000${threadId}`);
        return cancelled;
    }

    async withThreadBarrier<T>(canvasId: string, threadId: string, reason: string, operation: () => Promise<T>) {
        const key = `${canvasId}\u0000${threadId}`;
        if (this.threadBarriers.has(key)) throw new Error("Agent 会话正在关闭");
        this.threadBarriers.add(key);
        try {
            await this.cancelThreadAndWait(canvasId, threadId, reason);
            return await operation();
        } finally {
            this.threadBarriers.delete(key);
        }
    }
}

export class AgentThreadOperationQueue {
    private readonly tails = new Map<string, Promise<void>>();

    run<T>(canvasId: string, operation: () => Promise<T>) {
        const result = (this.tails.get(canvasId) || Promise.resolve()).then(operation);
        const tail = result.then(() => undefined, () => undefined);
        this.tails.set(canvasId, tail);
        void tail.finally(() => {
            if (this.tails.get(canvasId) === tail) this.tails.delete(canvasId);
        });
        return result;
    }
}

export function abortReason(signal: AbortSignal) {
    return signal.reason instanceof Error ? signal.reason : new Error("Agent Turn 已取消");
}

function cancelled(signal: AbortSignal) {
    if (signal.aborted) return Promise.reject<never>(abortReason(signal));
    return new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(abortReason(signal)), { once: true }));
}
