import crypto from "node:crypto";
import type { ServerResponse } from "node:http";

import { CANVAS_AGENT_PROTOCOL_VERSION, CANVAS_AGENT_SERVICE } from "./config.js";
import { canvasResultSchema, canvasSnapshotSchema, type ToolName } from "./schemas.js";
import { compactCanvasState, compactNode, compactToolResult, isToolName, nextCanvasX, parseToolInput } from "./tools.js";
import type { CanvasAgentAttachment, CanvasGroup, CanvasNode, CanvasNodePurpose, CanvasNodeType, CanvasSnapshot } from "./types.js";

type CanvasClient = { response: ServerResponse; connectionEpoch: string; lastStateSequence: number };
type PendingRequest = { canvasId: string; clientId: string; connectionEpoch: string; tool: ToolName; resolve: (value: unknown) => void; reject: (error: Error) => void };
type OwnedCanvasSnapshot = CanvasSnapshot & { projectId: string; clientId: string; connectionEpoch: string };
type CanvasSessionOptions = { onCanvasDisconnected?: (canvasId: string, reason: string) => void | Promise<unknown> };

export const MAX_CANVAS_STATE_BYTES = 8 * 1024 * 1024;

export class CanvasSession {
    private clients = new Map<string, CanvasClient>();
    private pending = new Map<string, PendingRequest>();
    private canvasState: OwnedCanvasSnapshot | null = null;
    private canvasTransition: Promise<void> | null = null;

    constructor(private readonly options: CanvasSessionOptions = {}) {}

    health() {
        return { ok: true, hasCanvas: Boolean(this.canvasState), clients: this.clients.size };
    }

    openEvents(url: URL, res: ServerResponse) {
        const clientId = url.searchParams.get("clientId") || crypto.randomUUID();
        const connectionEpoch = crypto.randomUUID();
        res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
        if (this.clients.size && !this.clients.has(clientId)) {
            sendEvent(res, "connection_error", { message: "检测到另一个已连接画布，请先关闭或断开后再连接当前画布" });
            res.end();
            return;
        }
        const previous = this.clients.get(clientId);
        if (previous) {
            this.clients.delete(clientId);
            this.rejectPending(clientId, previous.connectionEpoch, "画布连接已替换");
            this.releaseCanvas(clientId, previous.connectionEpoch, "画布连接已替换");
            previous.response.end();
        }
        this.clients.set(clientId, { response: res, connectionEpoch, lastStateSequence: 0 });
        sendEvent(res, "hello", { ok: true, clientId, connectionEpoch, service: CANVAS_AGENT_SERVICE, protocolVersion: CANVAS_AGENT_PROTOCOL_VERSION });
        const timer = setInterval(() => sendEvent(res, "ping", { time: Date.now() }), 15000);
        res.on("close", () => {
            clearInterval(timer);
            const current = this.clients.get(clientId);
            if (current?.response === res && current.connectionEpoch === connectionEpoch) {
                this.clients.delete(clientId);
                this.rejectPending(clientId, connectionEpoch, "画布连接已断开");
                this.releaseCanvas(clientId, connectionEpoch, "画布连接已断开");
            }
        });
    }

    hasActiveClient(clientId: string, connectionEpoch: string) {
        const client = this.clients.get(clientId);
        return Boolean(clientId && connectionEpoch && this.clients.size === 1 && client?.connectionEpoch === connectionEpoch);
    }

    async requireActiveCanvas(canvasId: string) {
        while (this.canvasTransition) await this.canvasTransition;
        const state = this.canvasState;
        if (!state || state.projectId !== canvasId || !this.hasActiveClient(state.clientId, state.connectionEpoch)) throw new Error("Agent 请求与当前连接画布不匹配");
        return state;
    }

    async requireActiveCanvasConnection(canvasId: string, clientId: string, connectionEpoch: string) {
        const state = await this.requireActiveCanvas(canvasId);
        if (!this.hasActiveClient(clientId, connectionEpoch) || state.clientId !== clientId || state.connectionEpoch !== connectionEpoch) throw new Error("Agent 请求与当前画布连接不匹配");
        return state;
    }

    updateState(body: unknown, clientId: string, connectionEpoch: string, stateSequence: number) {
        const client = this.activeClient(clientId, connectionEpoch);
        if (!client) throw new Error("当前画布连接不匹配");
        if (!Number.isSafeInteger(stateSequence) || stateSequence <= 0) throw new Error("画布状态顺序号无效");
        if (stateSequence <= client.lastStateSequence) {
            return { updated: false, canvasId: this.canvasState?.clientId === clientId && this.canvasState.connectionEpoch === connectionEpoch ? this.canvasState.projectId : "" };
        }
        let raw: string | undefined;
        try {
            raw = JSON.stringify(body);
        } catch {
            throw new Error("画布状态格式不正确");
        }
        if (typeof raw !== "string") throw new Error("画布状态格式不正确");
        if (Buffer.byteLength(raw, "utf8") > MAX_CANVAS_STATE_BYTES) throw new Error("画布状态过大");
        const parsed = canvasSnapshotSchema.safeParse(body);
        if (!parsed.success) throw new Error("画布状态格式不正确");
        if (this.canvasState?.clientId === clientId && this.canvasState.connectionEpoch === client.connectionEpoch && this.canvasState.projectId !== parsed.data.projectId) {
            const previousCanvasId = this.canvasState.projectId;
            this.rejectPending(clientId, client.connectionEpoch, "画布已切换");
            if (previousCanvasId) this.beginCanvasTransition(previousCanvasId, "画布已切换");
        }
        client.lastStateSequence = stateSequence;
        this.canvasState = { ...parsed.data, clientId, connectionEpoch: client.connectionEpoch } as OwnedCanvasSnapshot;
        return { updated: true, canvasId: parsed.data.projectId };
    }

    resolveResult(body: unknown, clientId: string, connectionEpoch: string, stateSequence = Number.NaN) {
        const client = this.activeClient(clientId, connectionEpoch);
        if (!client) throw new Error("当前画布连接不匹配");
        const parsed = canvasResultSchema.safeParse(body);
        if (!parsed.success) throw new Error("画布工具结果格式不正确");
        const item = this.pending.get(parsed.data.requestId);
        if (!item) throw new Error("画布工具请求不存在或已结束");
        if (item.clientId !== clientId || item.connectionEpoch !== client.connectionEpoch) throw new Error("画布工具请求不属于当前画布连接");
        if (item.canvasId !== parsed.data.canvasId || this.canvasState?.projectId !== item.canvasId) throw new Error("画布工具结果不属于当前画布");
        if (!parsed.data.error && item.tool === "canvas_apply_ops") {
            const state = canvasSnapshotSchema.safeParse(parsed.data.result);
            if (!state.success) throw new Error("画布工具结果缺少最新画布状态");
            if (state.data.projectId !== item.canvasId) throw new Error("画布工具结果不属于当前画布");
            if (!Number.isSafeInteger(stateSequence) || stateSequence <= 0) throw new Error("画布状态顺序号无效");
            if (stateSequence > client.lastStateSequence) {
                client.lastStateSequence = stateSequence;
                this.canvasState = { ...state.data, clientId, connectionEpoch: client.connectionEpoch } as OwnedCanvasSnapshot;
            }
        }
        this.pending.delete(parsed.data.requestId);
        parsed.data.error ? item.reject(new Error(parsed.data.error)) : item.resolve(compactToolResult(parsed.data.result));
    }

    emitAll(type: string, payload: unknown) {
        this.clients.forEach((client) => sendEvent(client.response, type, payload));
    }

    async callTool(name: unknown, rawInput: unknown) {
        if (this.canvasTransition) throw new Error("画布正在切换，暂不接受工具调用");
        if (!isToolName(name)) throw new Error(`未知工具：${String(name)}`);
        if (this.clients.size > 1) throw new Error("检测到多个已连接画布，请只保留一个画布连接后重试");
        const activeState = this.canvasState;
        if (!activeState || !this.hasActiveClient(activeState.clientId, activeState.connectionEpoch)) throw new Error("当前没有已连接画布");
        let tool: ToolName = name;
        let input = parseToolInput(tool, rawInput) as Record<string, unknown>;
        const readTool = ["canvas_get_state", "canvas_get_selection", "canvas_export_snapshot"].includes(tool);
        if (readTool && (!this.clients.size || !this.canvasState)) throw new Error("当前没有已连接画布");
        if (tool === "canvas_get_state" || tool === "canvas_export_snapshot") return compactCanvasState(this.canvasState);
        if (tool === "canvas_get_selection") {
            const ids = new Set(this.canvasState?.selectedNodeIds || []);
            const selectedGroupId = this.canvasState?.selectedGroupId;
            const group = selectedGroupId ? (this.canvasState?.groups || []).find((item) => item.id === selectedGroupId) || null : null;
            return { nodes: (this.canvasState?.nodes || []).filter((node) => ids.has(node.id)).map(compactNode), group: compactToolResult(group) };
        }
        if (tool === "canvas_create_node") {
            const data = input as { nodeType: CanvasNodeType; purpose: CanvasNodePurpose; title?: string; x?: number; y?: number; width?: number; height?: number; metadata?: Record<string, unknown> };
            input = { ops: [{ type: "add_node", nodeType: data.nodeType, purpose: data.purpose, title: data.title, position: { x: data.x ?? nextCanvasX(this.canvasState), y: data.y ?? 0 }, width: data.width, height: data.height, metadata: data.metadata }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_create_text_node") {
            const text = input as { text?: string; x?: number; y?: number; title?: string; width?: number; height?: number };
            input = { ops: [textNodeOp(text, text.x ?? nextCanvasX(this.canvasState), text.y ?? 0)] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_create_text_nodes") {
            const data = input as { items: Array<{ text: string; title?: string; x?: number; y?: number; width?: number; height?: number }>; x?: number; y?: number; gap?: number; direction?: "row" | "column" };
            const x = Number(data.x ?? nextCanvasX(this.canvasState));
            const y = Number(data.y ?? 0);
            const gap = Number(data.gap ?? 40);
            input = {
                ops: data.items.map((item, index) => textNodeOp(item, item.x ?? (data.direction === "row" ? x + index * (340 + gap) : x), item.y ?? (data.direction === "row" ? y : y + index * (240 + gap)))),
            };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_create_image_prompt_flow") {
            input = { ops: generationFlowOps({ ...(input as Record<string, unknown>), mode: "image" }, this.canvasState) };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_create_config_node") {
            const data = input as Record<string, unknown>;
            const x = Number(data.x ?? nextCanvasX(this.canvasState));
            const y = Number(data.y ?? 0);
            const mode = generationMode(data.mode);
            const targetId = `${mode}-${crypto.randomUUID()}`;
            const prompt = String(data.prompt || "");
            input = { ops: [generationTargetNodeOp(targetId, data, x, y), ...(data.autoRun ? [runGenerationOp(targetId, mode, prompt)] : [])] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_create_generation_flow") {
            input = { ops: generationFlowOps(input as Record<string, unknown>, this.canvasState) };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_generate_text" || tool === "canvas_generate_image" || tool === "canvas_generate_video" || tool === "canvas_generate_audio") {
            input = { ops: generationFlowOps({ ...(input as Record<string, unknown>), mode: tool.replace("canvas_generate_", ""), autoRun: true }, this.canvasState) };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_update_node") {
            const data = input as { id: string; patch?: Record<string, unknown>; metadata?: Record<string, unknown> };
            input = { ops: [{ type: "update_node", id: data.id, patch: data.patch, metadata: data.metadata }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_update_node_text") {
            const data = input as { id: string; text: string; title?: string };
            input = { ops: [{ type: "update_node", id: data.id, patch: { ...(data.title ? { title: data.title } : {}) }, metadata: { content: data.text, status: "success" } }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_move_nodes") {
            const data = input as { items: Array<{ id: string; x?: number; y?: number; dx?: number; dy?: number }> };
            input = {
                ops: data.items.map((item) => {
                    const current = findNode(this.canvasState, item.id);
                    return { type: "update_node", id: item.id, patch: { position: { x: item.x ?? ((current?.position.x || 0) + (item.dx || 0)), y: item.y ?? ((current?.position.y || 0) + (item.dy || 0)) } } };
                }),
            };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_resize_node") {
            const data = input as { id: string; width: number; height: number; freeResize?: boolean };
            input = { ops: [{ type: "update_node", id: data.id, patch: { width: data.width, height: data.height }, metadata: data.freeResize === undefined ? undefined : { freeResize: data.freeResize } }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_delete_nodes") {
            input = { ops: [{ type: "delete_node", ids: (input as { ids: string[] }).ids }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_connect_nodes") {
            const data = input as { connections: Array<{ fromNodeId: string; toNodeId: string }> };
            input = { ops: data.connections.map((connection) => ({ type: "connect_nodes", ...connection })) };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_select_nodes") {
            input = { ops: [{ type: "select_nodes", ids: (input as { ids: string[] }).ids }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_set_viewport") {
            input = { ops: [{ type: "set_viewport", viewport: (input as { viewport: unknown }).viewport }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_run_generation") {
            const data = input as { nodeId: string; mode?: string; prompt?: string };
            const target = findNode(this.canvasState, data.nodeId);
            if (!target) throw new Error(`画布操作引用了不存在的节点：${data.nodeId}`);
            input = { ops: [runGenerationOp(data.nodeId, data.mode ? generationMode(data.mode) : nodeGenerationMode(target), data.prompt)] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_create_group") {
            const data = input as { nodeIds: string[]; title?: string; color?: string };
            input = { ops: [{ type: "create_group", nodeIds: data.nodeIds, title: data.title, color: data.color }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_update_group") {
            const data = input as { id: string; nodeIds?: string[]; title?: string; color?: string };
            input = { ops: [{ type: "update_group", id: data.id, nodeIds: data.nodeIds, title: data.title, color: data.color }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_delete_group") {
            input = { ops: [{ type: "delete_group", id: (input as { id: string }).id }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_run_group") {
            input = { ops: [{ type: "run_group", id: (input as { id: string }).id }] };
            tool = "canvas_apply_ops";
        }
        if (tool === "canvas_place_attachment") {
            const data = input as { attachmentId: string; targetNodeId?: string; position?: { x: number; y: number }; title?: string };
            input = { ops: [{ type: "place_attachment", attachmentId: data.attachmentId, targetNodeId: data.targetNodeId, position: data.position, title: data.title }] };
            tool = "canvas_apply_ops";
        }
        if (tool !== "canvas_apply_ops") throw new Error(`未知工具：${tool}`);
        if (!this.clients.size) throw new Error("当前没有已连接画布");
        validateCanvasOps(input.ops, this.canvasState);
        return await this.requestCanvasTool(tool, input);
    }

    private async requestCanvasTool(name: ToolName, input: Record<string, unknown>) {
        const requestId = crypto.randomUUID();
        const state = this.canvasState;
        if (!state || !this.hasActiveClient(state.clientId, state.connectionEpoch)) throw new Error("当前没有已连接画布");
        const canvasId = state.projectId;
        const clientId = state.clientId;
        const client = this.clients.get(clientId);
        if (!client) throw new Error("当前没有已连接画布");
        sendEvent(client.response, "tool_call", { requestId, canvasId, name, input });
        return await new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.pending.delete(requestId);
                reject(new Error("画布操作超时"));
            }, 90000);
            this.pending.set(requestId, { canvasId, clientId, connectionEpoch: client.connectionEpoch, tool: name, resolve: (value) => (clearTimeout(timer), resolve(value)), reject: (error) => (clearTimeout(timer), reject(error)) });
        });
    }

    private activeClient(clientId: string, connectionEpoch: string) {
        return this.hasActiveClient(clientId, connectionEpoch) ? this.clients.get(clientId) : undefined;
    }

    private rejectPending(clientId: string, connectionEpoch: string, message: string) {
        this.pending.forEach((item, requestId) => {
            if (item.clientId !== clientId || item.connectionEpoch !== connectionEpoch) return;
            this.pending.delete(requestId);
            item.reject(new Error(message));
        });
    }

    private releaseCanvas(clientId: string, connectionEpoch: string, reason: string) {
        if (this.canvasState?.clientId !== clientId || this.canvasState.connectionEpoch !== connectionEpoch) return;
        const canvasId = this.canvasState.projectId;
        this.canvasState = null;
        if (canvasId) this.beginCanvasTransition(canvasId, reason);
    }

    private beginCanvasTransition(canvasId: string, reason: string) {
        let cleanup: void | Promise<unknown>;
        try {
            cleanup = this.options.onCanvasDisconnected?.(canvasId, reason);
        } catch {
            cleanup = undefined;
        }
        const cleanupTransition = Promise.resolve(cleanup).then(() => undefined, () => undefined);
        const previousTransition = this.canvasTransition;
        const transition = previousTransition ? Promise.all([previousTransition, cleanupTransition]).then(() => undefined) : cleanupTransition;
        this.canvasTransition = transition;
        void transition.finally(() => {
            if (this.canvasTransition === transition) this.canvasTransition = null;
        });
    }
}

function sendEvent(res: ServerResponse, type: string, payload: unknown) {
    res.write(`event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function textNodeOp(input: { id?: string; text?: string; title?: string; width?: number; height?: number }, x: number, y: number) {
    return { type: "add_node", id: input.id, purpose: "resource", nodeType: "text", title: input.title, position: { x, y }, width: input.width, height: input.height, metadata: { content: input.text || "", status: "success", fontSize: 14 } };
}

function generationTargetNodeOp(id: string, input: Record<string, unknown>, x: number, y: number) {
    const mode = generationMode(input.mode);
    const prompt = String(input.prompt || "");
    return {
        type: "add_node",
        id,
        purpose: "generation",
        nodeType: mode,
        title: String(input.title || generationTitle(mode)),
        position: { x, y },
        width: typeof input.width === "number" ? input.width : undefined,
        height: typeof input.height === "number" ? input.height : undefined,
        metadata: cleanRecord({
            generationMode: mode,
            composerContent: prompt,
            prompt,
            status: "idle",
            model: input.model,
            size: input.size,
            quality: input.quality,
            count: input.count,
            seconds: input.seconds,
            vquality: input.vquality,
            generateAudio: input.generateAudio,
            watermark: input.watermark,
            videoParams: input.videoParams,
            audioVoice: input.audioVoice,
            audioFormat: input.audioFormat,
            audioSpeed: input.audioSpeed,
            audioInstructions: input.audioInstructions,
        }),
    };
}

function generationFlowOps(input: Record<string, unknown>, state: CanvasSnapshot | null) {
    const mode = generationMode(input.mode);
    const prompt = String(input.prompt || "");
    const x = Number(input.x ?? nextCanvasX(state));
    const y = Number(input.y ?? 0);
    const textId = `text-${crypto.randomUUID()}`;
    const targetId = `${mode}-${crypto.randomUUID()}`;
    const referenceNodeIds = Array.isArray(input.referenceNodeIds) ? input.referenceNodeIds.filter((id): id is string => typeof id === "string") : [];
    const tokens = [`@[node:${textId}]`, ...referenceNodeIds.map((id) => `@[node:${id}]`)];
    const targetInput = { ...input, title: input.title || generationTitle(mode), prompt: tokens.join("\n") };
    return [
        textNodeOp({ id: textId, text: prompt, title: "提示词" }, x, y),
        generationTargetNodeOp(targetId, targetInput, x + 420, y),
        { type: "connect_nodes", fromNodeId: textId, toNodeId: targetId },
        ...referenceNodeIds.map((fromNodeId) => ({ type: "connect_nodes", fromNodeId, toNodeId: targetId })),
        { type: "select_nodes", ids: [targetId] },
        ...(input.autoRun ? [runGenerationOp(targetId, mode, tokens.join("\n"))] : []),
    ];
}

function runGenerationOp(nodeId: string, mode: "text" | "image" | "video" | "audio", prompt?: string) {
    return { type: "run_generation", nodeId, mode, prompt };
}

function generationMode(value: unknown): "text" | "image" | "video" | "audio" {
    return value === "text" || value === "video" || value === "audio" ? value : "image";
}

function generationTitle(mode: "text" | "image" | "video" | "audio") {
    if (mode === "text") return "文本生成";
    if (mode === "video") return "视频生成";
    if (mode === "audio") return "音频生成";
    return "图片生成";
}

function findNode(state: CanvasSnapshot | null, id: string): CanvasNode | undefined {
    return (state?.nodes || []).find((node) => node.id === id);
}

function nodeGenerationMode(node: CanvasNode): "text" | "image" | "video" | "audio" {
    const metadataMode = node.metadata?.generationMode;
    if (metadataMode === "text" || metadataMode === "image" || metadataMode === "video" || metadataMode === "audio") return metadataMode;
    return node.type;
}

export function validateCanvasOps(value: unknown, state: CanvasSnapshot | null) {
    if (!Array.isArray(value)) throw new Error("画布操作不能为空");
    const nodes = new Map((state?.nodes || []).map((node) => [node.id, node.type]));
    const nodePurposes = new Map((state?.nodes || []).map((node) => [node.id, node.purpose]));
    const groups = new Map((state?.groups || []).map((group) => [group.id, group]));
    const attachments = new Map((state?.attachments || []).map((attachment) => [attachment.id, attachment]));
    const connections = (state?.connections || []).map(({ id, fromNodeId, toNodeId }) => ({ id, fromNodeId, toNodeId }));
    const connectionIds = new Set(connections.map((connection) => connection.id));
    const endpointKeys = new Set(connections.map(connectionKey));
    value.forEach((raw, index) => {
        const op = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
        const type = String(op.type || "");
        if (type === "add_node") {
            const id = stringValue(op.id);
            const purpose = canvasNodePurpose(op.purpose);
            if (purpose === "resource" && op.nodeType === "audio") throw new Error("音频暂不支持纯资源节点");
            if (id && nodes.has(id)) throw new Error(`画布节点 ID 已存在：${id}`);
            if (id) {
                nodes.set(id, canvasNodeType(op.nodeType));
                nodePurposes.set(id, purpose);
            }
            return;
        }
        if (type === "update_node") return requireNode(nodes, stringValue(op.id));
        if (type === "run_generation") {
            const nodeId = stringValue(op.nodeId);
            requireNode(nodes, nodeId);
            if (nodePurposes.get(nodeId) === "resource") throw new Error("纯资源节点不能触发生成");
            return;
        }
        if (type === "connect_nodes") {
            const fromNodeId = stringValue(op.fromNodeId);
            const toNodeId = stringValue(op.toNodeId);
            requireNode(nodes, fromNodeId);
            requireNode(nodes, toNodeId);
            if (nodePurposes.get(toNodeId) === "resource") throw new Error("纯资源节点不能接收上游输入");
            if (fromNodeId === toNodeId) throw new Error("画布不能连接节点自身");
            const id = stringValue(op.id);
            if (id && connectionIds.has(id)) throw new Error(`画布连线 ID 已存在：${id}`);
            const key = connectionKey({ fromNodeId, toNodeId });
            if (endpointKeys.has(key)) throw new Error(`画布节点之间的连线已存在：${fromNodeId} -> ${toNodeId}`);
            if (wouldCreateCycle(fromNodeId, toNodeId, connections)) throw new Error("画布连线不能形成循环依赖");
            connections.push({ id: id || `canvas-agent-op-${index}`, fromNodeId, toNodeId });
            if (id) connectionIds.add(id);
            endpointKeys.add(key);
            return;
        }
        if (type === "select_nodes") {
            stringValues(op.ids).forEach((id) => requireNode(nodes, id));
            return;
        }
        if (type === "create_group") {
            const id = stringValue(op.id);
            if (id && groups.has(id)) throw new Error(`画布 Group ID 已存在：${id}`);
            const nodeIds = stringValues(op.nodeIds);
            nodeIds.forEach((nodeId) => requireNode(nodes, nodeId));
            if (id) groups.set(id, { id, title: stringValue(op.title), nodeIds, position: { x: 0, y: 0 }, width: 32, height: 32 });
            return;
        }
        if (type === "update_group") {
            const id = stringValue(op.id);
            const group = requireGroup(groups, id);
            if (Array.isArray(op.nodeIds)) {
                const nodeIds = stringValues(op.nodeIds);
                nodeIds.forEach((nodeId) => requireNode(nodes, nodeId));
                groups.set(id, { ...group, nodeIds });
            }
            return;
        }
        if (type === "delete_group") {
            const id = stringValue(op.id);
            requireGroup(groups, id);
            groupContainerIds(id, groups).forEach((groupId) => groups.delete(groupId));
            return;
        }
        if (type === "run_group") {
            requireGroup(groups, stringValue(op.id));
            return;
        }
        if (type === "place_attachment") {
            const attachment = requireAttachment(attachments, stringValue(op.attachmentId));
            const targetNodeId = stringValue(op.targetNodeId);
            if (targetNodeId) {
                const targetType = requireNode(nodes, targetNodeId);
                if (targetType !== attachment.kind) throw new Error(`附件类型 ${attachment.kind} 与目标节点类型 ${targetType} 不兼容`);
            }
            return;
        }
        if (type === "delete_node") {
            const ids = deleteNodeIds(op, nodes);
            if (!ids.length && !stringValue(op.nodeType)) throw new Error("删除节点操作没有指定目标");
            if (!ids.length) return;
            ids.forEach((id) => requireNode(nodes, id));
            ids.forEach((id) => {
                nodes.delete(id);
                nodePurposes.delete(id);
            });
            const deletedNodeIds = new Set(ids);
            groups.forEach((group, id) => groups.set(id, { ...group, nodeIds: group.nodeIds.filter((nodeId) => !deletedNodeIds.has(nodeId)) }));
            deleteConnectionsForNodes(connections, connectionIds, endpointKeys, deletedNodeIds);
            return;
        }
        if (type === "delete_connections" && op.all !== true) {
            const ids = Array.from(new Set([...stringValues(op.ids), ...(stringValue(op.id) ? [stringValue(op.id)] : [])]));
            if (!ids.length) throw new Error("删除连线操作没有指定目标");
            ids.forEach((id) => {
                if (!connectionIds.has(id)) throw new Error(`画布操作引用了不存在的连线：${id}`);
                deleteConnection(connections, connectionIds, endpointKeys, id);
            });
            return;
        }
        if (type === "delete_connections") {
            connections.splice(0);
            connectionIds.clear();
            endpointKeys.clear();
        }
    });
    if (hasCycle(connections)) throw new Error("画布连线不能形成循环依赖");
}

function requireNode(nodes: Map<string, CanvasNodeType>, id: string) {
    const type = nodes.get(id);
    if (!id || !type) throw new Error(`画布操作引用了不存在的节点：${id || "(empty)"}`);
    return type;
}

function requireGroup(groups: Map<string, CanvasGroup>, id: string) {
    const group = groups.get(id);
    if (!id || !group) throw new Error(`画布操作引用了不存在的 Group：${id || "(empty)"}`);
    return group;
}

function requireAttachment(attachments: Map<string, CanvasAgentAttachment>, id: string) {
    const attachment = attachments.get(id);
    if (!id || !attachment) throw new Error(`画布操作引用了不存在的附件：${id || "(empty)"}`);
    return attachment;
}

function groupContainerIds(id: string, groups: Map<string, CanvasGroup>) {
    const ids = new Set<string>();
    const pending = [id];
    while (pending.length) {
        const current = pending.pop() as string;
        if (ids.has(current)) continue;
        ids.add(current);
        const group = groups.get(current);
        (group?.childGroupIds || []).forEach((childId) => pending.push(childId));
        groups.forEach((candidate) => {
            if (candidate.parentGroupId === current) pending.push(candidate.id);
        });
    }
    return ids;
}

function deleteNodeIds(op: Record<string, unknown>, nodes: Map<string, CanvasNodeType>) {
    const ids = Array.from(new Set([...stringValues(op.ids), ...(stringValue(op.id) ? [stringValue(op.id)] : [])]));
    if (ids.length) return ids;
    const nodeType = stringValue(op.nodeType);
    if (!nodeType) return [];
    return deleteNodesByType(nodes, nodeType);
}

function deleteNodesByType(nodes: Map<string, CanvasNodeType>, nodeType: string) {
    if (!isCanvasNodeType(nodeType)) throw new Error(`未知画布节点类型：${nodeType}`);
    return [...nodes].filter(([, type]) => type === nodeType).map(([id]) => id);
}

function deleteConnectionsForNodes(connections: Array<{ id: string; fromNodeId: string; toNodeId: string }>, connectionIds: Set<string>, endpointKeys: Set<string>, nodeIds: Set<string>) {
    for (let index = connections.length - 1; index >= 0; index -= 1) {
        const connection = connections[index];
        if (nodeIds.has(connection.fromNodeId) || nodeIds.has(connection.toNodeId)) deleteConnection(connections, connectionIds, endpointKeys, connection.id);
    }
}

function deleteConnection(connections: Array<{ id: string; fromNodeId: string; toNodeId: string }>, connectionIds: Set<string>, endpointKeys: Set<string>, id: string) {
    const index = connections.findIndex((connection) => connection.id === id);
    if (index < 0) return;
    const [connection] = connections.splice(index, 1);
    connectionIds.delete(id);
    endpointKeys.delete(connectionKey(connection));
}

function connectionKey(connection: { fromNodeId: string; toNodeId: string }) {
    return `${connection.fromNodeId}\u0000${connection.toNodeId}`;
}

function wouldCreateCycle(fromNodeId: string, toNodeId: string, connections: Array<{ fromNodeId: string; toNodeId: string }>) {
    const downstream = new Map<string, string[]>();
    connections.forEach((connection) => downstream.set(connection.fromNodeId, [...(downstream.get(connection.fromNodeId) || []), connection.toNodeId]));
    const stack = [toNodeId];
    const visited = new Set<string>();
    while (stack.length) {
        const current = stack.pop() as string;
        if (current === fromNodeId) return true;
        if (visited.has(current)) continue;
        visited.add(current);
        (downstream.get(current) || []).forEach((id) => stack.push(id));
    }
    return false;
}

function hasCycle(connections: Array<{ fromNodeId: string; toNodeId: string }>) {
    const downstream = new Map<string, string[]>();
    connections.forEach((connection) => downstream.set(connection.fromNodeId, [...(downstream.get(connection.fromNodeId) || []), connection.toNodeId]));
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const visit = (node: string): boolean => {
        if (visiting.has(node)) return true;
        if (visited.has(node)) return false;
        visiting.add(node);
        const cycle = (downstream.get(node) || []).some(visit);
        visiting.delete(node);
        visited.add(node);
        return cycle;
    };
    return [...downstream.keys()].some(visit);
}

function canvasNodeType(value: unknown): CanvasNodeType {
    return isCanvasNodeType(value) ? value : "text";
}

function canvasNodePurpose(value: unknown): CanvasNodePurpose {
    if (value === "generation" || value === "resource") return value;
    throw new Error("节点用途必须是 generation 或 resource");
}

function isCanvasNodeType(value: unknown): value is CanvasNodeType {
    return value === "image" || value === "text" || value === "video" || value === "audio";
}

function stringValue(value: unknown) {
    return typeof value === "string" ? value : "";
}

function stringValues(value: unknown) {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function cleanRecord(value: Record<string, unknown>) {
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== ""));
}
