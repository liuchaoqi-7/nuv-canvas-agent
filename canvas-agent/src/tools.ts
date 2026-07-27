import { toolInputSchemas, toolNames, type ToolName } from "./schemas.js";
import type { CanvasNode, CanvasSnapshot } from "./types.js";

const MAX_SUMMARY_DEPTH = 5;
const MAX_SUMMARY_ARRAY_ITEMS = 24;
const MAX_SUMMARY_OBJECT_ENTRIES = 32;
const MAX_SUMMARY_STRING_LENGTH = 240;
const MEDIA_SUMMARY = "[已省略媒体数据]";
const SENSITIVE_SUMMARY = "[已省略敏感数据]";
const MEDIA_VALUE = /^(?:data:[^,]*,|blob:|(?:https?:)?\/\/\S+\.(?:avif|gif|jpe?g|png|svg|webp|mp3|m4a|ogg|wav|mp4|mov|webm)(?:[?#]\S*)?$)/i;
const BASE64_VALUE = /^[a-z0-9+/_-]{128,}={0,2}$/i;
const MEDIA_KEY = /^(?:dataurl|base64|imageurl|videourl|audiourl|mediaurl|thumbnail|thumbnailurl|preview|previewurl)$/i;
const SENSITIVE_KEY = /(?:api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|authorization|cookie|credential|hash$|password|private[_-]?key|secret|signature|token$)/i;
const SAFE_IDENTIFIER_KEY = /^(?:id|.*Id|.*Ids|requestId|projectId|canvasId|threadId|turnId)$/;
const SAFE_MEDIA_TEXT_KEY = /^(?:id|.*Id|kind|type|title|name|status|mimeType|createdAt|updatedAt)$/;
const JWT_VALUE = /^[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}$/;
const HEX_SECRET = /^[a-f0-9]{32,}$/i;

export function isToolName(name: unknown): name is ToolName {
    return typeof name === "string" && toolNames.includes(name as ToolName);
}

export function parseToolInput(name: ToolName, input: unknown) {
    return toolInputSchemas[name].parse(input ?? {});
}

export function compactCanvasState(state: CanvasSnapshot | null) {
    if (!state) throw new Error("当前没有已连接画布");
    return {
        projectId: compactValue(state.projectId, 0, "projectId"),
        title: compactValue(state.title, 0, "title"),
        nodes: (state.nodes || []).map(compactNode),
        connections: (state.connections || []).map(({ id, fromNodeId, toNodeId }) => ({ id, fromNodeId, toNodeId })),
        groups: compactValue(state.groups || [], 0, "groups"),
        selectedNodeIds: state.selectedNodeIds || [],
        selectedGroupId: state.selectedGroupId || null,
        attachments: compactValue(state.attachments || [], 0, "attachments"),
        viewport: compactValue(state.viewport, 0, "viewport"),
    };
}

export function compactNode(node: CanvasNode) {
    return {
        id: node.id,
        type: node.type,
        purpose: node.purpose,
        title: compactValue(node.title, 0, "title"),
        position: compactValue(node.position, 0, "position"),
        width: node.width,
        height: node.height,
        metadata: compactValue(node.metadata || {}, 0, "metadata", isMediaNodeType(node.type)),
    };
}

export function compactToolResult(value: unknown): unknown {
    return compactValue(value, 0);
}

function compactValue(value: unknown, depth: number, key = "", mediaContext = false): unknown {
    if (SENSITIVE_KEY.test(key)) return SENSITIVE_SUMMARY;
    if (typeof value === "string") return mediaContext && !SAFE_MEDIA_TEXT_KEY.test(key) ? MEDIA_SUMMARY : compactString(value, key);
    if (value == null || typeof value === "undefined" || typeof value === "number" || typeof value === "boolean") return value;
    if (depth >= MAX_SUMMARY_DEPTH) return "[已省略嵌套数据]";
    if (Array.isArray(value)) return value.slice(0, MAX_SUMMARY_ARRAY_ITEMS).map((item) => compactValue(item, depth + 1, key, mediaContext));
    if (!isRecord(value)) return "[已省略非 JSON 数据]";
    const entries = Object.entries(value);
    const mediaRecord = mediaContext || isMediaRecord(value);
    const result = Object.fromEntries(entries.slice(0, MAX_SUMMARY_OBJECT_ENTRIES).map(([itemKey, item]) => [itemKey, mediaRecord && isMediaProperty(itemKey) ? MEDIA_SUMMARY : compactValue(item, depth + 1, itemKey, mediaRecord)]));
    if (entries.length > MAX_SUMMARY_OBJECT_ENTRIES) result.__summary = `已省略 ${entries.length - MAX_SUMMARY_OBJECT_ENTRIES} 个字段`;
    return result;
}

function compactString(value: string, key: string) {
    if (MEDIA_KEY.test(key) || MEDIA_VALUE.test(value) || isBase64Media(value)) return MEDIA_SUMMARY;
    if (!SAFE_IDENTIFIER_KEY.test(key) && sensitiveString(value)) return SENSITIVE_SUMMARY;
    return value.length > MAX_SUMMARY_STRING_LENGTH ? `${value.slice(0, 120)}...（已截断，原长 ${value.length}）` : value;
}

function sensitiveString(value: string) {
    if (JWT_VALUE.test(value) || HEX_SECRET.test(value) || /^(?:bearer\s+|sk-[A-Za-z0-9_-]{16,})/i.test(value) || /[?&](?:api[_-]?key|credential|secret|signature|token)=/i.test(value)) return true;
    return BASE64_VALUE.test(value) && /[a-z]/i.test(value) && /\d/.test(value);
}

function isBase64Media(value: string) {
    if (!BASE64_VALUE.test(value)) return false;
    try {
        const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
        if (normalized.length % 4 === 1) return false;
        const prefix = Buffer.from(normalized, "base64").subarray(0, 16);
        const text = prefix.toString("ascii").trimStart().toLowerCase();
        return (
            prefix.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ||
            prefix.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
            prefix.subarray(0, 3).toString("ascii") === "GIF" ||
            (prefix.subarray(0, 4).toString("ascii") === "RIFF" && ["WEBP", "WAVE"].includes(prefix.subarray(8, 12).toString("ascii"))) ||
            prefix.subarray(0, 4).toString("ascii") === "OggS" ||
            prefix.subarray(0, 3).toString("ascii") === "ID3" ||
            prefix.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) ||
            prefix.subarray(4, 8).toString("ascii") === "ftyp" ||
            text.startsWith("<svg")
        );
    } catch {
        return false;
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isMediaRecord(value: Record<string, unknown>) {
    return isMediaNodeType(value.kind) || isMediaNodeType(value.type);
}

function isMediaNodeType(value: unknown) {
    return value === "image" || value === "video" || value === "audio";
}

function isMediaProperty(key: string) {
    return key === "content" || key === "url" || key === "src" || key === "uri" || MEDIA_KEY.test(key);
}

export function nextCanvasX(state: CanvasSnapshot | null) {
    const nodes = state?.nodes || [];
    return nodes.length ? Math.max(...nodes.map((node) => node.position.x + node.width)) + 80 : 0;
}
