import * as crypto from "node:crypto";
import * as zlib from "node:zlib";
import { concat, encodeMessage, encodeString, encodeVarintField, frameEnvelope, iterFields } from "./wire.js";
import { buildMetadata, cascadeConnectHeaders } from "./metadata.js";
import { normalizeToolSchemaForGemini } from "./gemini-schema.js";
import { trace } from "../debug.js";
import { DevinProviderError, devinContextOverflowError } from "../errors.js";
function compareCodeUnits(left, right) {
    return left < right ? -1 : left > right ? 1 : 0;
}
function canonicalizeJsonValue(value, ancestors) {
    if (value === null || typeof value !== "object")
        return value;
    if (ancestors.has(value))
        throw new TypeError("Converting circular structure to JSON");
    ancestors.add(value);
    try {
        if (Array.isArray(value)) {
            return value.map((entry) => canonicalizeJsonValue(entry, ancestors));
        }
        const record = value;
        const canonical = {};
        for (const key of Object.keys(record).sort(compareCodeUnits)) {
            canonical[key] = canonicalizeJsonValue(record[key], ancestors);
        }
        return canonical;
    }
    finally {
        ancestors.delete(value);
    }
}
/**
 * Canonicalize JSON-schema property insertion order. Tool list order is the
 * advertised epoch order from `resolveTurnToolState` — do not re-sort here or
 * a grow that appends `bash` after `write` gets rewritten to `bash, write`
 * and retokenizes the tools prefix.
 */
export function canonicalizeToolDefs(tools) {
    return tools.map((tool) => ({
        ...tool,
        parameters: canonicalizeJsonValue(tool.parameters ?? {}, new Set()),
    }));
}
/** UTF-16 name order for the first catalog freeze and for newcomers only. */
export function toolsInFixedOrder(tools) {
    return tools
        .map((tool) => ({ ...tool }))
        .sort((left, right) => {
        const a = left.name ?? "";
        const b = right.name ?? "";
        return a < b ? -1 : a > b ? 1 : 0;
    });
}
function encodeImageData(img) {
    const parts = [
        encodeString(1, img.base64Data),
        encodeString(2, img.mimeType),
    ];
    if (img.caption)
        parts.push(encodeString(3, img.caption));
    return concat(...parts);
}
function encodeVideoData(vid) {
    const parts = [];
    if (vid.base64Data)
        parts.push(encodeString(1, vid.base64Data));
    if (vid.mimeType)
        parts.push(encodeString(2, vid.mimeType));
    if (vid.url)
        parts.push(encodeString(3, vid.url));
    return concat(...parts);
}
function encodeDocumentData(doc) {
    const parts = [];
    if (doc.base64Data)
        parts.push(encodeString(1, doc.base64Data));
    if (doc.mimeType)
        parts.push(encodeString(2, doc.mimeType));
    if (doc.filename)
        parts.push(encodeString(3, doc.filename));
    if (doc.url)
        parts.push(encodeString(4, doc.url));
    return concat(...parts);
}
function encodeChatToolCall(tc) {
    return concat(encodeString(1, tc.id), encodeString(2, tc.name), encodeString(3, tc.arguments));
}
const SOURCE_BY_ROLE = {
    user: 1,
    assistant: 2,
    system: 1,
    tool: 4,
};
function normalizeContent(content) {
    if (typeof content === "string")
        return [{ type: "text", text: content }];
    if (!Array.isArray(content))
        return [];
    const out = [];
    for (const p of content) {
        if (!p || typeof p !== "object")
            continue;
        if (p.type === "text" && typeof p.text === "string")
            out.push({ type: "text", text: p.text });
        else if (p.type === "image" && typeof p.base64Data === "string") {
            out.push({
                type: "image",
                mimeType: typeof p.mimeType === "string" ? p.mimeType : "image/png",
                base64Data: p.base64Data,
                caption: typeof p.caption === "string" ? p.caption : undefined,
            });
        }
        else if (p.type === "video" && (typeof p.base64Data === "string" || typeof p.url === "string")) {
            out.push({
                type: "video",
                mimeType: typeof p.mimeType === "string" ? p.mimeType : "video/mp4",
                base64Data: typeof p.base64Data === "string" ? p.base64Data : undefined,
                url: typeof p.url === "string" ? p.url : undefined,
            });
        }
        else if (p.type === "document" && (typeof p.base64Data === "string" || typeof p.url === "string" || typeof p.filename === "string")) {
            out.push({
                type: "document",
                mimeType: typeof p.mimeType === "string" ? p.mimeType : "application/octet-stream",
                filename: typeof p.filename === "string" ? p.filename : undefined,
                base64Data: typeof p.base64Data === "string" ? p.base64Data : undefined,
                url: typeof p.url === "string" ? p.url : undefined,
            });
        }
        else if (p.type === "image_url" && p.image_url) {
            const imgRef = p.image_url;
            const url = typeof imgRef === "string" ? imgRef : (imgRef.url ?? "");
            const m = url.match(/^data:([^;]+);base64,(.+)$/);
            if (m)
                out.push({ type: "image", mimeType: m[1], base64Data: m[2] });
        }
    }
    return out;
}
function collapseSystemIntoUser(messages) {
    const out = [];
    let pending = [];
    const flush = (c) => c.filter((p) => p.type === "text").map(p => p.text).join("\n");
    for (const m of messages) {
        if (m.role === "system") {
            const t = flush(normalizeContent(m.content));
            if (t)
                pending.push(t);
        }
        else if (m.role === "user" && pending.length) {
            const parts = normalizeContent(m.content);
            const userText = flush(parts);
            const attachments = parts.filter(p => p.type === "image" || p.type === "video" || p.type === "document");
            const wrapped = `<system>\n${pending.join("\n\n")}\n</system>\n${userText}`;
            out.push({ role: "user", content: [{ type: "text", text: wrapped }, ...attachments] });
            pending = [];
        }
        else {
            out.push(m);
        }
    }
    if (pending.length)
        out.push({ role: "user", content: [{ type: "text", text: `<system>\n${pending.join("\n\n")}\n</system>` }] });
    return out;
}
/**
 * Keep only tool calls and results that pair.
 *
 * OpenCode 1.x and 2.0 both replay history through this encoder. Abort and
 * compaction can leave a tool result whose assistant call never landed, or a
 * call whose result never landed. Either side makes Cascade fail the whole
 * request with `invalid_argument`, so unpaired calls and results are dropped
 * and the turn continues as text.
 */
function dropOrphanToolMessages(messages) {
    const callIds = new Set();
    const resultIds = new Set();
    for (const m of messages) {
        if (m.role === "assistant" && m.tool_calls) {
            for (const tc of m.tool_calls)
                if (tc.id)
                    callIds.add(tc.id);
        }
        else if (m.role === "tool" && m.tool_call_id) {
            resultIds.add(m.tool_call_id);
        }
    }
    const out = [];
    for (const m of messages) {
        if (m.role === "tool") {
            if (!m.tool_call_id) {
                trace("dropOrphanToolMessages: dropping tool message without tool_call_id");
                continue;
            }
            if (!callIds.has(m.tool_call_id)) {
                trace(`dropOrphanToolMessages: dropping orphan tool result ${m.tool_call_id.slice(0, 12)} (no matching assistant tool call)`);
                continue;
            }
            out.push(m);
            continue;
        }
        if (m.role === "assistant" && m.tool_calls?.length) {
            const kept = m.tool_calls.filter((tc) => tc.id && resultIds.has(tc.id));
            if (kept.length !== m.tool_calls.length) {
                trace(`dropOrphanToolMessages: dropping ${m.tool_calls.length - kept.length} assistant tool call(s) without a result`);
            }
            if (kept.length === 0) {
                const { tool_calls: _dropped, ...rest } = m;
                // No text and no thinking left either — drop the empty shell instead of
                // sending a blank assistant prompt.
                const c = rest.content;
                const hasText = typeof c === "string" ? c.trim().length > 0 : Array.isArray(c) ? c.length > 0 : true;
                const hasThinking = typeof rest.thinking === "string" ? rest.thinking.trim().length > 0 : false;
                if (!hasText && !hasThinking) {
                    trace("dropOrphanToolMessages: dropping assistant message left empty after orphan call removal");
                    continue;
                }
                out.push(rest);
            }
            else if (kept.length !== m.tool_calls.length) {
                out.push({ ...m, tool_calls: kept });
            }
            else {
                out.push(m);
            }
            continue;
        }
        out.push(m);
    }
    return out;
}
function encodeChatMessagePrompt(content, source, opts) {
    const textParts = content.filter((p) => p.type === "text");
    const imageParts = content.filter((p) => p.type === "image");
    const videoParts = content.filter((p) => p.type === "video");
    const documentParts = content.filter((p) => p.type === "document");
    const joined = textParts.map(p => p.text).join("\n");
    const parts = [
        encodeVarintField(2, source),
        encodeString(3, joined),
        encodeVarintField(4, Math.max(1, Math.floor(joined.length / 4))),
        encodeVarintField(5, 1),
    ];
    if (opts?.toolCallId)
        parts.push(encodeString(7, opts.toolCallId));
    if (opts?.toolCalls?.length) {
        for (const tc of opts.toolCalls)
            parts.push(encodeMessage(6, encodeChatToolCall(tc)));
    }
    for (const img of imageParts)
        parts.push(encodeMessage(10, encodeImageData(img)));
    if (opts?.thinking)
        parts.push(encodeString(11, opts.thinking));
    for (const vid of videoParts)
        parts.push(encodeMessage(20, encodeVideoData(vid)));
    for (const doc of documentParts)
        parts.push(encodeMessage(21, encodeDocumentData(doc)));
    return concat(...parts);
}
const MAX_TOOL_DESC_LEN = 6998;
function encodeToolDef(tool) {
    const rawDesc = tool.description ?? "";
    const desc = rawDesc.length > MAX_TOOL_DESC_LEN ? rawDesc.slice(0, MAX_TOOL_DESC_LEN - 24) + "\n...(truncated)" : rawDesc;
    return concat(encodeString(1, tool.name), encodeString(2, desc), encodeString(3, JSON.stringify(tool.parameters ?? {})));
}
function encodeCompletionConfiguration(opts = {}) {
    const enc64 = (fieldNum, n) => {
        const b = Buffer.alloc(8);
        b.writeDoubleLE(n, 0);
        return concat(Uint8Array.from([(fieldNum << 3) | 1]), new Uint8Array(b));
    };
    return concat(encodeVarintField(1, 1), encodeVarintField(2, 64000), encodeVarintField(3, opts.maxOutputTokens ?? 128_000), enc64(5, opts.temperature ?? 0.7), enc64(6, opts.topP ?? 0.95), encodeVarintField(7, opts.topK ?? 50), enc64(8, 1.0), enc64(11, 1.0));
}
/** `PromptCacheOptions.type = EPHEMERAL` (`GetChatMessageRequest.#13`). */
function encodeEphemeralPromptCache() {
    return encodeMessage(13, encodeVarintField(1, 1));
}
export function buildGetChatMessageRequest(args) {
    const metadata = buildMetadata({ apiKey: args.apiKey, userJwt: args.userJwt, sessionId: args.sessionId, requestId: args.requestId, triggerId: args.triggerId });
    const collapsed = dropOrphanToolMessages(collapseSystemIntoUser(args.messages));
    const promptParts = collapsed.map(m => encodeMessage(3, encodeChatMessagePrompt(normalizeContent(m.content), SOURCE_BY_ROLE[m.role] ?? 1, {
        toolCallId: m.role === "tool" ? m.tool_call_id : undefined,
        toolCalls: m.role === "assistant" ? m.tool_calls : undefined,
        thinking: m.role === "assistant" ? m.thinking : undefined,
    })));
    const completion = encodeCompletionConfiguration(args.completionOpts ?? {});
    let toolDefs = canonicalizeToolDefs(args.tools ?? []);
    if (args.normalizeGeminiTools) {
        toolDefs = toolDefs.map((tool) => ({
            ...tool,
            parameters: normalizeToolSchemaForGemini(tool.parameters),
        }));
    }
    const toolParts = toolDefs.map(t => encodeMessage(10, encodeToolDef(t)));
    const cacheKey = (args.promptCacheKey || args.cascadeId || args.sessionId).trim();
    const executionId = (args.executionId || args.promptId).trim();
    return concat(encodeMessage(1, metadata), ...promptParts, encodeVarintField(7, args.requestType ?? 5), encodeMessage(8, completion), ...toolParts, encodeEphemeralPromptCache(), encodeString(16, args.cascadeId), encodeString(17, args.promptId), // prompt_id (was wrongly on #22)
    encodeString(21, args.modelUid), encodeString(22, executionId), // execution_id
    ...(args.modelAssignmentJwt ? [encodeString(26, args.modelAssignmentJwt)] : []), ...(cacheKey ? [encodeString(27, cacheKey)] : []));
}
/** Encoded history the server can shrink, excluding the active user tail. ~512 KiB is the overflow heuristic. */
export const LARGE_HISTORY_OVERFLOW_BYTES = 512 * 1024;
export function shrinkableHistoryBytes(request) {
    const prompts = [];
    for (const field of iterFields(request)) {
        if (field.num === 3 && field.wire === 2 && field.value instanceof Uint8Array)
            prompts.push(field.value);
    }
    if (prompts.length === 0)
        return 0;
    let end = prompts.length;
    const last = prompts[prompts.length - 1];
    let source;
    for (const inner of iterFields(last)) {
        if (inner.num === 2 && inner.wire === 0)
            source = Number(inner.value);
    }
    if (source === 1)
        end -= 1;
    let bytes = 0;
    for (let i = 0; i < end; i++)
        bytes += prompts[i].length;
    return bytes;
}
export function isLargeHistoryOverflow(input) {
    if (input.emittedOutput)
        return false;
    if ((input.code ?? "").toLowerCase() !== "invalid_argument")
        return false;
    if (!/\binternal error\b/i.test(input.message))
        return false;
    return input.historyBytes >= (input.threshold ?? LARGE_HISTORY_OVERFLOW_BYTES);
}
function readDouble(bytes) {
    return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getFloat64(0, true);
}
export function* decodeChatFrame(proto) {
    let creditCost;
    let committedCreditCost;
    let committedAcuCost;
    let sawCredit = false;
    for (const f of iterFields(proto)) {
        if (f.num === 3 && f.wire === 2 && f.value instanceof Uint8Array) {
            const s = new TextDecoder().decode(f.value);
            if (s)
                yield { kind: "text", text: s };
        }
        else if (f.num === 9 && f.wire === 2 && f.value instanceof Uint8Array) {
            const s = new TextDecoder().decode(f.value);
            if (s)
                yield { kind: "reasoning", text: s };
        }
        else if (f.num === 6 && f.wire === 2 && f.value instanceof Uint8Array) {
            let id;
            let name;
            let argsDelta;
            for (const sf of iterFields(f.value)) {
                if (sf.wire === 2 && sf.value instanceof Uint8Array) {
                    const s = new TextDecoder().decode(sf.value);
                    if (sf.num === 1)
                        id = s;
                    else if (sf.num === 2)
                        name = s;
                    else if (sf.num === 3)
                        argsDelta = s;
                }
            }
            if (id !== undefined && name !== undefined)
                yield { kind: "tool_call_start", id, name };
            if (argsDelta !== undefined)
                yield { kind: "tool_call_args", argsDelta, ...(id !== undefined ? { id } : {}) };
        }
        else if (f.num === 5 && f.wire === 0) {
            const v = Number(f.value);
            let reason = "stop";
            if (v === 10)
                reason = "tool_calls";
            else if (v === 11)
                reason = "content_filter";
            else if (v === 1 || v === 3)
                reason = "length";
            yield { kind: "finish", reason };
        }
        else if (f.num === 7 && f.wire === 2 && f.value instanceof Uint8Array) {
            // #7 can be either metadata (first frame) or ModelUsageStats (closing).
            // Distinguish by presence of #2 input / #3 output.
            let inputTokens;
            let outputTokens;
            let cacheRead;
            let cacheWrite;
            let hasUsage = false;
            for (const sf of iterFields(f.value)) {
                if (sf.wire === 0) {
                    const v = Number(sf.value);
                    if (sf.num === 2) {
                        inputTokens = v;
                        hasUsage = true;
                    }
                    else if (sf.num === 3) {
                        outputTokens = v;
                        hasUsage = true;
                    }
                    else if (sf.num === 5) {
                        cacheRead = v;
                        hasUsage = true;
                    }
                    else if (sf.num === 4) {
                        cacheWrite = v;
                        hasUsage = true;
                    }
                }
            }
            if (hasUsage && (inputTokens !== undefined || outputTokens !== undefined)) {
                yield {
                    kind: "usage",
                    promptTokens: inputTokens,
                    completionTokens: outputTokens,
                    totalTokens: (inputTokens ?? 0) + (outputTokens ?? 0),
                    cacheReadTokens: cacheRead,
                    cacheWriteTokens: cacheWrite,
                    cachedTokens: cacheRead,
                };
            }
        }
        else if (f.num === 14 && f.wire === 0) {
            creditCost = Number(f.value);
            sawCredit = true;
        }
        else if (f.num === 18 && f.wire === 0) {
            committedCreditCost = Number(f.value);
            sawCredit = true;
        }
        else if (f.num === 22 && f.wire === 1 && f.value instanceof Uint8Array && f.value.byteLength >= 8) {
            committedAcuCost = readDouble(f.value);
            sawCredit = true;
        }
        else if (f.num === 23 && f.wire === 2 && f.value instanceof Uint8Array) {
            const uid = new TextDecoder().decode(f.value).trim();
            if (uid)
                yield { kind: "actual_model", uid };
        }
        else if (f.num === 28 && f.wire === 2 && f.value instanceof Uint8Array) {
            // Response Statistics — contains aggregated usage in some captures, but primary is #7.
            // Parse #28 as fallback: look for nested #2 entries with metric_id
            const usage = decodeUsageBlock(f.value);
            if (usage)
                yield usage;
        }
    }
    if (sawCredit) {
        yield {
            kind: "credits",
            ...(creditCost !== undefined ? { creditCost } : {}),
            ...(committedCreditCost !== undefined ? { committedCreditCost } : {}),
            ...(committedAcuCost !== undefined && Number.isFinite(committedAcuCost) ? { committedAcuCost } : {}),
        };
    }
}
function decodeUsageBlock(buf) {
    // Fallback for #28 Response Statistics block (rsvedant style) — not primary for devin but handle if present
    let promptTokens;
    let completionTokens;
    let cachedTokens;
    for (const f of iterFields(buf)) {
        if (f.num !== 2 || f.wire !== 2 || !(f.value instanceof Uint8Array))
            continue;
        let metric;
        let value;
        for (const sf of iterFields(f.value)) {
            if (sf.num === 5 && sf.wire === 2)
                metric = Buffer.from(sf.value).toString();
            else if (sf.num === 4 && sf.wire === 2) {
                for (const ssf of iterFields(sf.value)) {
                    if (ssf.num === 2 && ssf.wire === 5)
                        value = Buffer.from(ssf.value).readFloatLE(0);
                }
            }
        }
        if (metric && value !== undefined && Number.isFinite(value)) {
            const n = Math.round(value);
            if (metric === "input_tokens")
                promptTokens = n;
            else if (metric === "output_tokens")
                completionTokens = n;
            else if (metric === "cached_tokens" || metric === "cache_read_input_tokens")
                cachedTokens = n;
        }
    }
    if (promptTokens === undefined && completionTokens === undefined)
        return null;
    return {
        kind: "usage",
        promptTokens,
        completionTokens,
        totalTokens: (promptTokens ?? 0) + (completionTokens ?? 0),
        cachedTokens,
        cacheReadTokens: cachedTokens,
    };
}
export class CloudChatError extends Error {
    code;
    constructor(message, code) {
        super(message);
        this.code = code;
        this.name = "CloudChatError";
    }
}
function frameConnectStream(proto, gzip) {
    let payload = proto;
    let flags = 0x00;
    if (gzip) {
        payload = zlib.gzipSync(proto);
        flags |= 0x01;
    }
    return frameEnvelope(payload, flags);
}
export async function* streamChatEvents(req) {
    const host = (req.apiServerUrl ?? "https://server.codeium.com").replace(/\/$/, "");
    const cascadeId = req.cascadeId ?? crypto.randomUUID();
    const sessionId = req.sessionId ?? cascadeId;
    const promptId = crypto.randomUUID();
    const proto = buildGetChatMessageRequest({
        apiKey: req.apiKey,
        userJwt: req.userJwt,
        modelUid: req.modelUid,
        messages: req.messages,
        tools: req.tools,
        cascadeId,
        promptId,
        sessionId,
        executionId: promptId,
        promptCacheKey: req.promptCacheKey ?? cascadeId,
        requestId: BigInt(Date.now()),
        triggerId: crypto.randomUUID(),
        modelAssignmentJwt: req.modelAssignmentJwt,
        normalizeGeminiTools: req.normalizeGeminiTools,
    });
    const body = frameConnectStream(proto, true);
    trace(`GetChatMessage protoBytes=${proto.length} framedBytes=${body.length}`);
    let resp;
    try {
        resp = await fetch(`${host}/exa.api_server_pb.ApiServerService/GetChatMessage`, {
            method: "POST",
            headers: cascadeConnectHeaders("stream"),
            body: body,
            signal: req.signal,
        });
    }
    catch (e) {
        trace(`GetChatMessage fetch failed: ${e.message} host=${host} model=${req.modelUid}`);
        throw e;
    }
    if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        const snippet = text.slice(0, 800);
        trace(`GetChatMessage failed HTTP ${resp.status}: ${snippet} host=${host} model=${req.modelUid} msgs=${req.messages.length} tools=${req.tools?.length ?? 0}`);
        throw new CloudChatError(`GetChatMessage HTTP ${resp.status}: ${snippet.slice(0, 400)}`, String(resp.status));
    }
    if (!resp.body) {
        trace(`GetChatMessage no body stream host=${host} model=${req.modelUid}`);
        throw new CloudChatError("No body stream");
    }
    const reader = resp.body.getReader();
    let queued = [];
    let queuedBytes = 0;
    const peek = (n) => {
        if (queuedBytes < n)
            return null;
        if (queued.length === 1 && queued[0].length >= n)
            return queued[0].slice(0, n);
        const parts = [];
        let rem = n;
        for (const c of queued) {
            if (rem <= 0)
                break;
            if (c.length <= rem) {
                parts.push(c);
                rem -= c.length;
            }
            else {
                parts.push(c.slice(0, rem));
                rem = 0;
            }
        }
        const total = n;
        const out = new Uint8Array(total);
        let off = 0;
        for (const p of parts) {
            out.set(p, off);
            off += p.length;
        }
        return out;
    };
    const drop = (n) => {
        queuedBytes -= n;
        let rem = n;
        while (rem > 0 && queued.length) {
            const h = queued[0];
            if (h.length <= rem) {
                queued.shift();
                rem -= h.length;
            }
            else {
                queued[0] = h.slice(rem);
                rem = 0;
            }
        }
    };
    let sawEos = false;
    let emittedOutput = false;
    let trailerError = null;
    while (true) {
        const { value, done } = await reader.read();
        if (done)
            break;
        if (value) {
            queued.push(value);
            queuedBytes += value.length;
        }
        while (queuedBytes >= 5) {
            const header = peek(5);
            if (!header)
                break;
            const flags = header[0];
            const len = new DataView(header.buffer, header.byteOffset + 1, 4).getUint32(0, false);
            if (queuedBytes < 5 + len)
                break;
            drop(5);
            const raw = peek(len) ?? new Uint8Array(0);
            drop(len);
            let payload = raw;
            if (flags & 0x01) {
                try {
                    payload = zlib.gunzipSync(raw);
                }
                catch (e) {
                    trace(`GetChatMessage gunzip failed: ${e.message}`);
                    throw new CloudChatError(`gunzip failed: ${e.message}`);
                }
            }
            const eos = (flags & 0x02) !== 0;
            if (eos) {
                sawEos = true;
                const text = new TextDecoder().decode(payload);
                if (text && text.includes('"error"')) {
                    try {
                        const j = JSON.parse(text);
                        if (j.error?.message)
                            trailerError = { code: j.error.code, message: j.error.message };
                    }
                    catch {
                        trailerError = { message: text };
                    }
                }
                continue;
            }
            for (const ev of decodeChatFrame(payload)) {
                if (ev.kind === "text" || ev.kind === "reasoning" || ev.kind === "tool_call_start" || ev.kind === "tool_call_args") {
                    emittedOutput = true;
                }
                yield ev;
            }
        }
    }
    if (trailerError) {
        const historyBytes = shrinkableHistoryBytes(proto);
        trace(`GetChatMessage trailer error code=${trailerError.code ?? ""} message=${trailerError.message.slice(0, 800)} host=${host} model=${req.modelUid} protoBytes=${proto.length} framedBytes=${body.length} historyBytes=${historyBytes}`);
        if (isLargeHistoryOverflow({
            code: trailerError.code,
            message: trailerError.message,
            historyBytes,
            emittedOutput,
        })) {
            trace(`GetChatMessage trailer error mapped to context overflow historyBytes=${historyBytes} protoBytes=${proto.length} framedBytes=${body.length}`);
            throw devinContextOverflowError(`Cascade rejected the turn (invalid_argument) after ${historyBytes} bytes of history`, `${host}/exa.api_server_pb.ApiServerService/GetChatMessage`);
        }
        // Surface quota errors as non-transient so OpenCode shows message instead of retrying as "overloaded"
        const isQuota = trailerError.code === "failed_precondition" && /quota has been exhausted/i.test(trailerError.message);
        if (isQuota) {
            throw new DevinProviderError(trailerError.message, { code: trailerError.code, transient: false, replaySafe: false });
        }
        throw new CloudChatError(trailerError.message, trailerError.code);
    }
    if (!sawEos) {
        // tolerate missing EOS for some mocks
        trace(`GetChatMessage missing EOS host=${host} model=${req.modelUid} sawEos=${sawEos}`);
    }
}
