import { type ClientIdentity } from "./protocol/metadata.js";
export declare const DEVIN_VARIANT_PARAMETERS_KEY = "devinVariantParameters";
export declare const DEVIN_WIRE_MODEL_ID_KEY = "devinModelId";
export type ModelParameterValue = {
    id: string;
    value: string;
};
export type ModelVariant = {
    key: string;
    parameterValues: ModelParameterValue[];
    displayName: string;
    isDefaultNonMax: boolean;
    isDefaultMax: boolean;
};
export type ModelInfo = {
    id: string;
    displayName?: string;
    family?: string;
    supportsThinking?: boolean;
    supportsAgent?: boolean;
    supportsImages?: boolean;
    supportsVideo?: boolean;
    supportsDocuments?: boolean;
    maxContext?: number;
    maxContextForMaxMode?: number;
    supportsMaxMode?: boolean;
    maxOutput?: number;
    /** Server-side router (`adaptive` and similar). Chat must call AssignModel first. */
    requiresAssignModel?: boolean;
    variants: ModelVariant[];
    cost?: {
        input: number;
        output: number;
        cache_read?: number;
        cache_write?: number;
    };
};
export declare class DevinVariantSelectionError extends Error {
    constructor(message: string);
}
export declare function normalizeModelParameterValues(value: unknown): ModelParameterValue[] | null;
export declare function normalizeModelCache(value: unknown): ModelCache | null;
export declare function extractDevinVariantParameters(providerOptions: Record<string, unknown> | undefined): ModelParameterValue[] | undefined;
/**
 * Reconstruct Devin's flat `model_uid` from an OpenCode base id + variant
 * parameters. Devin has no parameter marketplace — each effort/speed/thinking
 * combo is a distinct uid (`claude-opus-5-medium`, `MODEL_…_THINKING`, …).
 * OpenCode only sees the base id with parameter-only variants.
 *
 * Inverse of `variantNameToParams` in `model-config.ts`.
 * `thinking=false` → bare base (paired non-thinking models have no suffix).
 */
export declare function wireModelIdFromBaseAndParams(baseId: string, params: ModelParameterValue[] | undefined): string;
export declare function clearDevinWireIdAliases(): void;
export declare function rememberDevinLiveCatalog(models: readonly ModelInfo[]): void;
export declare function lookupDevinLiveModel(id: string): ModelInfo | undefined;
export declare function clearDevinLiveCatalog(): void;
export declare function clearDevinAssignModels(): void;
export declare function registerDevinAssignModel(wireId: string): void;
export declare function modelRequiresAssignModel(wireId: string | undefined): boolean;
export type CatalogDisposition = "chat" | "assign-router" | "subagent" | "internal" | "fusion" | "disabled";
/**
 * Cascade catalog rules:
 * - `subagent-default` is a Task wire token, not a picker model.
 * - Display slots 4 (quick-review) and 6 (internal-default) stay hidden.
 * - A router flag with harness uids is a composite pairing. Omit it; the
 *   server rejects the composite uid and the lead is not remapped here.
 * - A router flag with an empty harness list (`adaptive`) needs AssignModel.
 */
export declare function catalogDisposition(input: {
    modelUid: string;
    disabled?: boolean;
    displayOption?: number;
    isModelRouter?: boolean;
    harnessUids?: readonly string[];
    showDisabled?: boolean;
}): CatalogDisposition;
export declare function discoveryRpcOrder(identity?: ClientIdentity): readonly string[];
export declare function registerDevinWireIdAlias(baseId: string, params: ModelParameterValue[], wireId: string): void;
export declare function lookupDevinWireIdAlias(baseId: string, params: ModelParameterValue[] | undefined): string | undefined;
export declare function resolveDevinWireModelId(providerOptions: Record<string, unknown> | undefined, fallback: string, params?: ModelParameterValue[]): string;
export type ModelCache = {
    models: ModelInfo[];
    fetchedAt: number;
    schemaVersion?: number;
};
export declare function cacheFilePath(cacheDir: string): string;
export declare function readCache(cacheDir: string): Promise<ModelCache | null>;
export declare function isCacheFresh(cache: ModelCache, ttlMs?: number): boolean;
export declare function writeCacheDirect(cacheDir: string, cache: ModelCache): Promise<void>;
export declare function isCacheFreshWithTtl(cache: ModelCache, ttlMs?: number): boolean;
/** Short, non-reversible scope so two accounts sharing a cache dir do not share one refresh. */
export declare function modelRefreshAccountKey(accessToken: string): string;
export declare function refreshModelCache(cacheDir: string, fetcher: () => Promise<ModelInfo[]>, options?: {
    forceAfterInflight?: boolean;
    accountKey?: string;
}): Promise<ModelInfo[]>;
export declare function fetchModels(accessToken: string, opts?: {
    baseURL?: string;
    signal?: AbortSignal;
}): Promise<ModelInfo[]>;
/**
 * Fetch live model list with stale-while-revalidate and deduplication.
 * Fresh cache → serve immediately + background refresh; stale cache → try
 * refresh and serve stale on failure; no cache → must fetch.
 */
export declare function discoverModels(accessToken: string, cacheDir: string, opts?: {
    baseURL?: string;
    signal?: AbortSignal;
    forceRefresh?: boolean;
}): Promise<ModelInfo[]>;
export declare function parseCascadeModelConfigs(buf: Uint8Array, skipped?: Set<string>): ModelInfo[];
