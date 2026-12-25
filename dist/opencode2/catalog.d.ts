import { type ModelInfo } from "../models.js";
import { type OpenCode2ModelCost } from "../pricing.js";
import type { ConnectionInfo, ModelVariantInfo, ProviderEditor } from "./types.js";
/**
 * In-memory provider registration for the OpenCode 2.0 plugin — the replacement
 * for the classic plugin's `config` hook.
 *
 * Model naming, thinking suffixes, and long-context tiering are NOT reimplemented
 * here: we run the shared `modelsToConfig` and translate its output into the 2.0
 * `Model.Info` shape, so every surface exposes an identical model list.
 */
/** Integration id owning Devin credentials. Matches the provider id. */
export declare const DEVIN_INTEGRATION_ID = "devin";
/**
 * `aisdk:` selects OpenCode 2.0's AI SDK path, which is what surfaces the
 * `aisdk.hook("sdk")` / `("language")` extension points we supply the provider
 * through. The suffix is this package's npm name so the host's built-in
 * fallback can still resolve it if our own hook is ever bypassed — that
 * fallback runs `npm.add(pkg)` against the *published* registry into
 * `<host-cache>/packages/<pkg>/node_modules/<pkg>`, ignoring any local
 * `file://` plugin path this process was loaded from.
 *
 * `DEVIN_OPENCODE2_DEV_ENTRY` overrides the suffix with an `aisdk:file://…`
 * spec instead, pointed at a local built entry file (e.g. `dist/index.js`,
 * which exports `createDevin`). The host's fallback recognizes `file://`
 * specs and imports them directly, skipping `npm.add` — the only way to
 * exercise a local build through that fallback path short of publishing.
 * Unset in production; only meant for local `opencode2 run` testing.
 */
export declare const DEVIN_AISDK_PACKAGE: string;
/**
 * Plain-object `Model.Info` equivalent used by `ctx.provider.transform`.
 */
export type CatalogModelInfo = {
    id: string;
    modelID: string;
    providerID: string;
    name: string;
    capabilities: {
        tools: boolean;
        input: string[];
        output: string[];
    };
    limit: {
        context: number;
        output: number;
    };
    variants: ModelVariantInfo[];
    status: "active";
    enabled: true;
    time: {
        released: number;
    };
    cost: OpenCode2ModelCost[];
    settings?: Record<string, unknown>;
};
/**
 * OpenCode 2.0 sorts the model picker by `time.released` descending.
 * `0` sinks every Devin model under the fold. Stamp process start (plus
 * catalog order) so the list stays discoverable and stable for this daemon.
 */
export declare const OPENCODE2_CATALOG_RELEASED_BASE_MS: number;
/** Translate one `modelsToConfig` entry into the 2.0 `Model.Info` shape. */
export declare function modelConfigEntryToInfo(id: string, entry: Record<string, any>, released?: number): CatalogModelInfo;
/** Full model map for the in-memory provider inventory. */
export declare function modelsToCatalogModelMap(models: ModelInfo[]): Record<string, CatalogModelInfo>;
/**
 * Publish discovered Devin models into the live provider inventory.
 *
 * Empty input is a no-op unless `clearWhenEmpty` is set (credential switch
 * that could not load the new account). When the host exposes `remove`,
 * call it before `add` so replacement does not depend on upsert semantics.
 */
export declare function applyDevinProviderInventory(editor: ProviderEditor, models: ModelInfo[], sourceConnection?: ConnectionInfo, options?: {
    clearWhenEmpty?: boolean;
}): void;
