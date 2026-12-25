import type { LanguageModelV3, LanguageModelV3CallOptions } from "@ai-sdk/provider";
import type { CreateDevinOptions } from "./index.js";
import type { ChatHistoryItem, ToolDef } from "./protocol/chat.js";
/** OpenCode session id header, if present — used for cascade/prompt_cache_key affinity. */
export declare function opencodeSessionKey(callOptions: LanguageModelV3CallOptions): string | undefined;
export declare const MAX_CACHE_DIAGNOSTIC_SESSIONS = 256;
export declare const MAX_TURN_STATE_SESSIONS = 256;
export declare function resetTurnToolCatalogForTests(): void;
/** Drop state only after the host confirms that the session is gone. */
export declare function clearTurnStateForSession(sessionKey: string): void;
/** Plugin teardown must not leave session epochs behind for the next setup. */
export declare function clearAllTurnState(): void;
/**
 * Advertisement must stay byte-stable across same-set shuffles and grows, or
 * Devin's tools prefix (GetChatMessageRequest #10) goes cold.
 *
 * Every advertised tool is host-executable. Shrink drops names the host
 * omitted and keeps their epoch positions for when they return. Compaction
 * and other zero-tool turns advertise [] so the summarizer cannot call tools;
 * the cached catalog is kept for the next nonempty turn.
 */
export declare function resolveTurnToolState(input: {
    sessionKey?: string;
    incomingTools: ToolDef[];
    isCompaction: boolean;
}): {
    advertisedTools: ToolDef[];
};
/** Exported for issue #1 round-trip tests (AI SDK v3 tool-call shapes). */
export declare function extractHistory(prompt: LanguageModelV3CallOptions["prompt"], workspaceRoot?: string): ChatHistoryItem[];
export declare function buildDevinOpenCodeGuidance(tools: ToolDef[], workspaceRoot: string): string | undefined;
export declare function createDevinLanguageModel(modelId: string, providerId: string, options: CreateDevinOptions): LanguageModelV3;
/** AI SDK V3 requires text-end / reasoning-end before finish or tool-call. */
export declare function spanEndParts(opts: {
    textStarted: boolean;
    reasoningStarted: boolean;
    textId: string;
    reasoningId: string;
}): Array<{
    type: "text-end" | "reasoning-end";
    id: string;
}>;
