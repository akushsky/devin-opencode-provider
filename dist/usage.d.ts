import type { LanguageModelV3Usage } from "@ai-sdk/provider";
export type DevinUsageCounters = {
    inputTokens: number;
    outputTokens: number;
    cacheRead: number;
    cacheWrite: number;
};
export type DevinCacheDiagnosticStats = {
    sessionKeyHash?: string;
    cascadeIdHash: string;
    promptCacheKeyHash?: string;
    modelId?: string;
    /** Prior turn for this session (undefined → cold). */
    prior?: DevinUsageCounters;
    /** Hash of advertised tools + system prompt + compaction flag. */
    prefixHash: string;
    systemPromptHash?: string;
    systemPromptSent: boolean;
    displayToolCalls: number;
};
/**
 * Per-request cache line from Devin ModelUsageStats. `perModelCallCache` is
 * unavailable because Devin exposes no such API.
 */
export declare function formatDevinCacheDiagnostics(counters: DevinUsageCounters, stats: DevinCacheDiagnosticStats): string;
/**
 * Turn-usage line. Status is `ok` when AI SDK totals match the raw counters
 * (and input parts sum when cacheRead is a partition of input).
 */
export declare function formatTurnUsageValidation(counters: DevinUsageCounters, usage: LanguageModelV3Usage): string;
export declare function buildLanguageModelV3UsageFromCounters(counters: DevinUsageCounters): LanguageModelV3Usage;
export declare function emptyLanguageModelV3Usage(): LanguageModelV3Usage;
