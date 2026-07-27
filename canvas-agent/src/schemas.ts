import { z } from "zod";

const recordSchema = z.record(z.unknown());
const coordinateSchema = z.number().min(-1_000_000).max(1_000_000);
const dimensionSchema = z.number().min(32).max(10_000);
const positionSchema = z.object({ x: coordinateSchema, y: coordinateSchema });
const viewportSchema = z.object({ x: coordinateSchema, y: coordinateSchema, k: z.number().min(0.05).max(5) });
const nodeTypeSchema = z.enum(["image", "text", "video", "audio"]);
const nodePurposeSchema = z.enum(["generation", "resource"]);
const mediaKindSchema = z.enum(["image", "video", "audio"]);
const generationModeSchema = z.enum(["text", "image", "video", "audio"]);
const maxAgentAttachmentPayloadBytes = 28 * 1024 * 1024;
const nodePatchSchema = z.object({ title: z.string().optional(), position: positionSchema.optional(), width: dimensionSchema.optional(), height: dimensionSchema.optional() }).strict();
const canvasIdSchema = z.string().min(1).max(256);
const canvasGroupSchema = z
    .object({
        id: canvasIdSchema,
        title: z.string().max(1_000),
        nodeIds: z.array(canvasIdSchema).max(10_000),
        childGroupIds: z.array(canvasIdSchema).max(10_000).optional(),
        parentGroupId: canvasIdSchema.optional(),
        position: positionSchema,
        width: dimensionSchema,
        height: dimensionSchema,
        color: z.string().max(256).optional(),
        collapsed: z.boolean().optional(),
        status: z.string().max(64).optional(),
        errorDetails: z.string().max(4_000).optional(),
    })
    .strict();
const canvasAttachmentSchema = z.object({ id: canvasIdSchema, name: z.string().max(1_000), mimeType: z.string().max(256), kind: mediaKindSchema, size: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER) }).strict();

const agentAttachmentSchema = z.object({
    id: canvasIdSchema,
    name: z.string().max(1_000).optional(),
    type: z.string().max(256).optional(),
    kind: mediaKindSchema,
    size: z.number().int().nonnegative().max(maxAgentAttachmentPayloadBytes).optional(),
    dataUrl: z.string().max(maxAgentAttachmentPayloadBytes).optional(),
}).strict().superRefine((attachment, context) => {
    if (attachment.type && !attachment.type.startsWith(`${attachment.kind}/`)) context.addIssue({ code: z.ZodIssueCode.custom, message: "附件类型与内容不匹配" });
    if (!attachment.dataUrl) return;
    const image = parseAgentImageDataURL(attachment.dataUrl);
    if (attachment.kind !== "image" || !image || (attachment.type && attachment.type !== image.mimeType) || (attachment.size !== undefined && attachment.size !== image.bytes)) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: "图片附件格式不正确" });
    }
});

export const agentAttachmentsSchema = z.array(agentAttachmentSchema).max(6).refine(
    (attachments) => attachments.reduce((total, attachment) => total + (attachment.dataUrl?.length || 0), 0) <= maxAgentAttachmentPayloadBytes,
    "附件总大小超出限制",
);

export const canvasSnapshotSchema = z
    .object({
        projectId: canvasIdSchema,
        title: z.string().max(1_000),
        nodes: z.array(z.object({ id: canvasIdSchema, purpose: nodePurposeSchema, type: nodeTypeSchema, title: z.string().max(1_000).optional(), position: positionSchema, width: dimensionSchema, height: dimensionSchema, metadata: recordSchema.optional() }).passthrough()).max(10_000),
        connections: z.array(z.object({ id: canvasIdSchema, fromNodeId: canvasIdSchema, toNodeId: canvasIdSchema }).passthrough()).max(30_000),
        groups: z.array(canvasGroupSchema).max(10_000),
        selectedNodeIds: z.array(canvasIdSchema).max(10_000),
        selectedGroupId: canvasIdSchema.nullable(),
        attachments: z.array(canvasAttachmentSchema).max(1_000),
        viewport: viewportSchema,
    })
    .strict();

export const canvasResultSchema = z.object({ requestId: canvasIdSchema, canvasId: canvasIdSchema, error: z.string().max(4_000).optional(), result: z.unknown().optional() }).strict();

function parseAgentImageDataURL(value: string) {
    const match = value.match(/^data:(image\/(?:gif|jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match || match[2].length % 4 !== 0) return null;
    const bytes = Buffer.from(match[2], "base64");
    if (!bytes.length || bytes.toString("base64") !== match[2]) return null;
    const mimeType = match[1];
    const signatureMatches = mimeType === "image/png"
        ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        : mimeType === "image/jpeg"
            ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
            : mimeType === "image/gif"
                ? ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii"))
                : bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
    return signatureMatches ? { mimeType, bytes: bytes.byteLength } : null;
}

export const toolNames = [
    "canvas_get_state",
    "canvas_get_selection",
    "canvas_export_snapshot",
    "canvas_apply_ops",
    "canvas_create_node",
    "canvas_create_text_node",
    "canvas_create_text_nodes",
    "canvas_create_config_node",
    "canvas_create_image_prompt_flow",
    "canvas_create_generation_flow",
    "canvas_generate_text",
    "canvas_generate_image",
    "canvas_generate_video",
    "canvas_generate_audio",
    "canvas_update_node",
    "canvas_update_node_text",
    "canvas_move_nodes",
    "canvas_resize_node",
    "canvas_delete_nodes",
    "canvas_connect_nodes",
    "canvas_select_nodes",
    "canvas_set_viewport",
    "canvas_run_generation",
    "canvas_create_group",
    "canvas_update_group",
    "canvas_delete_group",
    "canvas_run_group",
    "canvas_place_attachment",
] as const;
export type ToolName = (typeof toolNames)[number];

export const canvasOpSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("add_node"), purpose: nodePurposeSchema, nodeType: nodeTypeSchema.optional(), id: canvasIdSchema.optional(), title: z.string().max(1_000).optional(), x: coordinateSchema.optional(), y: coordinateSchema.optional(), width: dimensionSchema.optional(), height: dimensionSchema.optional(), position: positionSchema.optional(), metadata: recordSchema.optional() }).strict(),
    z.object({ type: z.literal("update_node"), id: canvasIdSchema, patch: nodePatchSchema.optional(), metadata: recordSchema.optional() }).strict(),
    z.object({ type: z.literal("delete_node"), id: canvasIdSchema.optional(), ids: z.array(canvasIdSchema).max(10_000).optional(), nodeType: nodeTypeSchema.optional() }).strict(),
    z.object({ type: z.literal("delete_connections"), id: canvasIdSchema.optional(), ids: z.array(canvasIdSchema).max(30_000).optional(), all: z.boolean().optional() }).strict(),
    z.object({ type: z.literal("connect_nodes"), id: canvasIdSchema.optional(), fromNodeId: canvasIdSchema, toNodeId: canvasIdSchema }).strict(),
    z.object({ type: z.literal("set_viewport"), viewport: viewportSchema }).strict(),
    z.object({ type: z.literal("select_nodes"), ids: z.array(canvasIdSchema).max(10_000) }).strict(),
    z.object({ type: z.literal("run_generation"), nodeId: canvasIdSchema, mode: generationModeSchema.optional(), prompt: z.string().max(100_000).optional() }).strict(),
    z.object({ type: z.literal("create_group"), id: canvasIdSchema.optional(), title: z.string().max(1_000).optional(), nodeIds: z.array(canvasIdSchema).min(1).max(10_000), color: z.string().max(256).optional() }).strict(),
    z.object({ type: z.literal("update_group"), id: canvasIdSchema, title: z.string().max(1_000).optional(), color: z.string().max(256).optional(), nodeIds: z.array(canvasIdSchema).max(10_000).optional() }).strict(),
    z.object({ type: z.literal("delete_group"), id: canvasIdSchema }).strict(),
    z.object({ type: z.literal("run_group"), id: canvasIdSchema }).strict(),
    z.object({ type: z.literal("place_attachment"), attachmentId: canvasIdSchema, targetNodeId: canvasIdSchema.optional(), position: positionSchema.optional(), title: z.string().max(1_000).optional() }).strict(),
]);

const textNodeSchema = z.object({
    text: z.string(),
    title: z.string().optional(),
    x: coordinateSchema.optional(),
    y: coordinateSchema.optional(),
    width: dimensionSchema.optional(),
    height: dimensionSchema.optional(),
});

const generationOptionsSchema = z.object({
    model: z.string().optional(),
    size: z.string().optional(),
    quality: z.string().optional(),
    count: z.number().optional(),
    seconds: z.string().optional(),
    vquality: z.string().optional(),
    generateAudio: z.string().optional(),
    watermark: z.string().optional(),
    videoParams: z.record(z.string(), z.string()).refine((value) => Object.keys(value).length <= 16, "视频参数最多 16 项").optional(),
    audioVoice: z.string().optional(),
    audioFormat: z.string().optional(),
    audioSpeed: z.string().optional(),
    audioInstructions: z.string().optional(),
});

const generationFlowSchema = z.object({
    prompt: z.string(),
    title: z.string().optional(),
    x: coordinateSchema.optional(),
    y: coordinateSchema.optional(),
    referenceNodeIds: z.array(z.string()).optional(),
});

export const toolInputSchemas = {
    canvas_get_state: z.object({}).passthrough(),
    canvas_get_selection: z.object({}).passthrough(),
    canvas_export_snapshot: z.object({}).passthrough(),
    canvas_apply_ops: z.object({ ops: z.array(canvasOpSchema) }),
    canvas_create_node: z.object({ nodeType: nodeTypeSchema, purpose: nodePurposeSchema, title: z.string().optional(), x: coordinateSchema.optional(), y: coordinateSchema.optional(), width: dimensionSchema.optional(), height: dimensionSchema.optional(), metadata: recordSchema.optional() }),
    canvas_create_text_node: z.object({ text: z.string().optional(), x: coordinateSchema.optional(), y: coordinateSchema.optional(), title: z.string().optional(), width: dimensionSchema.optional(), height: dimensionSchema.optional() }),
    canvas_create_text_nodes: z.object({ items: z.array(textNodeSchema).min(1), x: coordinateSchema.optional(), y: coordinateSchema.optional(), gap: z.number().min(0).max(10_000).optional(), direction: z.enum(["row", "column"]).optional() }),
    canvas_create_config_node: z.object({ prompt: z.string().optional(), mode: generationModeSchema.optional(), title: z.string().optional(), x: coordinateSchema.optional(), y: coordinateSchema.optional(), width: dimensionSchema.optional(), height: dimensionSchema.optional(), autoRun: z.boolean().optional() }).merge(generationOptionsSchema),
    canvas_create_image_prompt_flow: z.object({ prompt: z.string(), x: coordinateSchema.optional(), y: coordinateSchema.optional(), autoRun: z.boolean().optional() }).merge(generationOptionsSchema),
    canvas_create_generation_flow: generationFlowSchema.extend({ mode: generationModeSchema.optional(), autoRun: z.boolean().optional() }).merge(generationOptionsSchema),
    canvas_generate_text: generationFlowSchema.merge(generationOptionsSchema),
    canvas_generate_image: generationFlowSchema.merge(generationOptionsSchema),
    canvas_generate_video: generationFlowSchema.merge(generationOptionsSchema),
    canvas_generate_audio: generationFlowSchema.merge(generationOptionsSchema),
    canvas_update_node: z.object({ id: z.string(), patch: nodePatchSchema.optional(), metadata: recordSchema.optional() }),
    canvas_update_node_text: z.object({ id: z.string(), text: z.string(), title: z.string().optional() }),
    canvas_move_nodes: z.object({ items: z.array(z.object({ id: z.string(), x: coordinateSchema.optional(), y: coordinateSchema.optional(), dx: coordinateSchema.optional(), dy: coordinateSchema.optional() })).min(1) }),
    canvas_resize_node: z.object({ id: z.string(), width: dimensionSchema, height: dimensionSchema, freeResize: z.boolean().optional() }),
    canvas_delete_nodes: z.object({ ids: z.array(z.string()).min(1) }),
    canvas_connect_nodes: z.object({ connections: z.array(z.object({ fromNodeId: z.string(), toNodeId: z.string() })).min(1) }),
    canvas_select_nodes: z.object({ ids: z.array(z.string()) }),
    canvas_set_viewport: z.object({ viewport: viewportSchema }),
    canvas_run_generation: z.object({ nodeId: z.string(), mode: generationModeSchema.optional(), prompt: z.string().optional() }),
    canvas_create_group: z.object({ nodeIds: z.array(canvasIdSchema).min(1).max(10_000), title: z.string().max(1_000).optional(), color: z.string().max(256).optional() }).strict(),
    canvas_update_group: z.object({ id: canvasIdSchema, nodeIds: z.array(canvasIdSchema).max(10_000).optional(), title: z.string().max(1_000).optional(), color: z.string().max(256).optional() }).strict(),
    canvas_delete_group: z.object({ id: canvasIdSchema }).strict(),
    canvas_run_group: z.object({ id: canvasIdSchema }).strict(),
    canvas_place_attachment: z.object({ attachmentId: canvasIdSchema, targetNodeId: canvasIdSchema.optional(), position: positionSchema.optional(), title: z.string().max(1_000).optional() }).strict(),
} satisfies Record<ToolName, z.AnyZodObject>;

export const toolDescriptions: Record<ToolName, string> = {
    canvas_get_state: "读取当前网页画布的节点、连线、Group、聊天附件、选区和视口。",
    canvas_get_selection: "读取当前网页画布选中的节点或 Group。",
    canvas_export_snapshot: "导出当前画布快照，用于理解布局。",
    canvas_apply_ops: "批量操作当前网页画布。支持节点、连线、Group 和运行操作；聊天附件请按文件分别调用 canvas_place_attachment。",
    canvas_create_node: "创建任意类型节点。purpose 必须明确为 generation（生成节点）或 resource（纯资源节点）；纯资源节点仅支持 text、image、video。",
    canvas_create_text_node: "在当前画布创建单个文本节点。",
    canvas_create_text_nodes: "批量创建文本节点，适合生成标题、段落、脚本、说明等内容块。",
    canvas_create_config_node: "兼容旧工具名：创建自带生成能力的 text/image/video/audio 目标节点，可选择立即触发生成。",
    canvas_create_image_prompt_flow: "创建提示词文本节点和图片生成目标节点，并自动连线，可选择立即触发生图。",
    canvas_create_generation_flow: "创建通用生成流程：提示词文本节点、生成目标节点、参考节点连线，可用于文案、生图、视频或音频。",
    canvas_generate_text: "创建通用文本生成流程并立即触发生成。",
    canvas_generate_image: "创建通用图片生成流程并立即触发生成。",
    canvas_generate_video: "创建通用视频生成流程并立即触发生成。",
    canvas_generate_audio: "创建通用音频生成流程并立即触发生成。",
    canvas_update_node: "更新节点基础字段或 metadata。",
    canvas_update_node_text: "更新文本节点内容和标题。",
    canvas_move_nodes: "移动一个或多个节点，支持绝对坐标或 dx/dy 偏移。",
    canvas_resize_node: "调整节点尺寸。",
    canvas_delete_nodes: "删除指定节点及相关连线。",
    canvas_connect_nodes: "批量连接节点。",
    canvas_select_nodes: "设置当前选中节点。",
    canvas_set_viewport: "调整画布视口。",
    canvas_run_generation: "触发指定文本、图片、视频或音频节点生成。",
    canvas_create_group: "把指定节点放入一个新 Group。",
    canvas_update_group: "更新现有 Group 的名称、颜色或成员节点。",
    canvas_delete_group: "删除 Group 容器但保留其中节点。",
    canvas_run_group: "运行指定 Group，沿用画布现有运行锁、估价和结算规则。",
    canvas_place_attachment: "把一个聊天附件放入同类型节点，或在指定位置创建同类型素材节点；多个附件请分别调用。",
};
