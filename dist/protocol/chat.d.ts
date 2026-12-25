export type ContentPart = {
    type: "text";
    text: string;
} | {
    type: "image";
    mimeType: string;
    base64Data: string;
    caption?: string;
} | {
    type: "video";
    mimeType: string;
    base64Data?: string;
    url?: string;
} | {
    type: "document";
    mimeType: string;
    filename?: string;
    base64Data?: string;
    url?: string;
};
export type ChatHistoryItem = {
    role: "user" | "assistant" | "system" | "tool";
    content: string | ContentPart[];
    tool_call_id?: string;
    tool_calls?: Array<{
        id: string;
        name: string;
        arguments: string;
    }>;
    /** Assistant thinking text → ChatMessagePrompt.#11 (preserve_thinking replay). */
    thinking?: string;
};
export type ToolDef = {
    name: string;
    description: string;
    parameters: unknown;
};
/**
 * Canonicalize JSON-schema property insertion order. Tool list order is the
 * advertised epoch order from `resolveTurnToolState` — do not re-sort here or
 * a grow that appends `bash` after `write` gets rewritten to `bash, write`
 * and retokenizes the tools prefix.
 */
export declare function canonicalizeToolDefs(tools: readonly ToolDef[]): ToolDef[];
/** UTF-16 name order for the first catalog freeze and for newcomers only. */
export declare function toolsInFixedOrder<T extends {
    name?: string;
}>(tools: readonly T[]): T[];
export type CloudChatEvent = {
    kind: "text";
    text: string;
} | {
    kind: "reasoning";
    text: string;
} | {
    kind: "tool_call_start";
    id: string;
    name: string;
} | {
    kind: "tool_call_args";
    argsDelta: string;
    id?: string;
} | {
    kind: "finish";
    reason: "stop" | "tool_calls" | "length" | "content_filter";
} | {
    kind: "usage";
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    cachedTokens?: number;
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
} | {
    kind: "credits";
    creditCost?: number;
    committedCreditCost?: number;
    committedAcuCost?: number;
} | {
    kind: "actual_model";
    uid: string;
};
type BuildArgs = {
    apiKey: string;
    userJwt: string;
    modelUid: string;
    messages: ChatHistoryItem[];
    cascadeId: string;
    promptId: string;
    sessionId: string;
    /** Stable Responses/provider cache affinity (GetChatMessageRequest.#27). */
    promptCacheKey?: string;
    executionId?: string;
    requestId: bigint;
    triggerId: string;
    tools?: ToolDef[];
    requestType?: number;
    completionOpts?: {
        maxOutputTokens?: number;
        temperature?: number;
        topP?: number;
        topK?: number;
    };
    /** `GetChatMessageRequest.#26`, set after a successful AssignModel. */
    modelAssignmentJwt?: string;
    /** Collapse nullable JSON Schema unions before encoding tools. */
    normalizeGeminiTools?: boolean;
};
export declare function buildGetChatMessageRequest(args: BuildArgs): Uint8Array;
/** Encoded history the server can shrink, excluding the active user tail. ~512 KiB is the overflow heuristic. */
export declare const LARGE_HISTORY_OVERFLOW_BYTES: number;
export declare function shrinkableHistoryBytes(request: Uint8Array): number;
export declare function isLargeHistoryOverflow(input: {
    code?: string;
    message: string;
    historyBytes: number;
    emittedOutput: boolean;
    threshold?: number;
}): boolean;
export declare function decodeChatFrame(proto: Uint8Array): Generator<CloudChatEvent>;
export declare class CloudChatError extends Error {
    readonly code?: string | undefined;
    constructor(message: string, code?: string | undefined);
}
export declare function streamChatEvents(req: {
    apiKey: string;
    apiServerUrl?: string;
    modelUid: string;
    messages: ChatHistoryItem[];
    tools?: ToolDef[];
    cascadeId?: string;
    /** OpenCode/session affinity for metadata + prompt_cache_key. */
    sessionId?: string;
    promptCacheKey?: string;
    signal?: AbortSignal;
    userJwt: string;
    modelAssignmentJwt?: string;
    normalizeGeminiTools?: boolean;
}): AsyncGenerator<CloudChatEvent>;
export {};
