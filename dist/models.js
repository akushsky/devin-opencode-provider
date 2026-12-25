import { createHash } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import * as zlib from "node:zlib";
import { cascadeMintHost, resolveCascadeApiBase } from "./api-base.js";
import { MODEL_CACHE_FILE, MODEL_CACHE_SCHEMA_VERSION, MODEL_CACHE_TTL_MS } from "./shared.js";
import { CLI_USER_AGENT, DISPLAY_MODEL_ROUTER, INTERNAL_DISPLAY_SLOTS, buildCliMetadata, buildDiscoveryMetadata, buildWindsurfMetadata, resolveClientIdentity, } from "./protocol/metadata.js";
import { encodeMessage, iterFields } from "./protocol/wire.js";
import { getCachedUserAuth } from "./auth.js";
import { trace } from "./debug.js";
export const DEVIN_VARIANT_PARAMETERS_KEY = "devinVariantParameters";
export const DEVIN_WIRE_MODEL_ID_KEY = "devinModelId";
export class DevinVariantSelectionError extends Error {
    constructor(message) {
        super(`Devin variant selection ${message}`);
        this.name = "DevinVariantSelectionError";
    }
}
function isPlainRecord(value) {
    if (value === null || typeof value !== "object" || Array.isArray(value))
        return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}
function isNonEmptyString(value) {
    return typeof value === "string" && value.trim().length > 0;
}
function optionalString(record, names) {
    for (const name of names) {
        if (!Object.hasOwn(record, name))
            continue;
        if (record[name] === undefined)
            return undefined;
        return typeof record[name] === "string" ? record[name] : null;
    }
    return undefined;
}
function optionalBoolean(record, names) {
    for (const name of names) {
        if (!Object.hasOwn(record, name))
            continue;
        if (record[name] === undefined)
            return undefined;
        return typeof record[name] === "boolean" ? record[name] : null;
    }
    return undefined;
}
function optionalPositiveNumber(record, names) {
    for (const name of names) {
        if (!Object.hasOwn(record, name))
            continue;
        const value = record[name];
        if (value === undefined)
            return undefined;
        return typeof value === "number" && Number.isFinite(value) && value > 0
            ? value
            : null;
    }
    return undefined;
}
export function normalizeModelParameterValues(value) {
    if (!Array.isArray(value))
        return null;
    const parameters = [];
    for (const parameter of value) {
        if (!isPlainRecord(parameter))
            return null;
        if (!isNonEmptyString(parameter.id) || typeof parameter.value !== "string")
            return null;
        parameters.push({ id: parameter.id, value: parameter.value });
    }
    return parameters;
}
function normalizeVariant(value, fallbackName) {
    if (!isPlainRecord(value))
        return null;
    const parameters = normalizeModelParameterValues(value.parameterValues ?? value.parameter_values ?? []);
    if (!parameters)
        return null;
    const key = optionalString(value, ["key"]);
    const displayName = optionalString(value, ["displayName", "display_name"]);
    const isDefaultNonMax = optionalBoolean(value, ["isDefaultNonMax", "isDefaultNonMaxConfig", "is_default_non_max_config"]);
    const isDefaultMax = optionalBoolean(value, ["isDefaultMax", "isDefaultMaxConfig", "is_default_max_config"]);
    if (key === null || displayName === null || isDefaultNonMax === null || isDefaultMax === null)
        return null;
    if ((key !== undefined && !isNonEmptyString(key)) || (displayName !== undefined && !isNonEmptyString(displayName)))
        return null;
    return {
        key: key ?? fallbackName,
        displayName: displayName ?? fallbackName,
        parameterValues: parameters,
        isDefaultNonMax: isDefaultNonMax ?? false,
        isDefaultMax: isDefaultMax ?? false,
    };
}
function normalizeModelInfo(value) {
    if (!isPlainRecord(value) || !isNonEmptyString(value.id))
        return null;
    const rawVariants = value.variants ?? [];
    if (!Array.isArray(rawVariants))
        return null;
    const variants = rawVariants.map((v) => normalizeVariant(v, value.id));
    if (variants.some((v) => v === null))
        return null;
    const displayName = optionalString(value, ["displayName", "display_name"]);
    const family = optionalString(value, ["family"]);
    const supportsThinking = optionalBoolean(value, ["supportsThinking", "supports_thinking"]);
    const supportsAgent = optionalBoolean(value, ["supportsAgent", "supports_agent"]);
    const supportsImages = optionalBoolean(value, ["supportsImages", "supports_images"]);
    const supportsVideo = optionalBoolean(value, ["supportsVideo", "supports_video"]);
    const supportsDocuments = optionalBoolean(value, ["supportsDocuments", "supports_documents"]);
    const supportsMaxMode = optionalBoolean(value, ["supportsMaxMode", "supports_max_mode"]);
    const requiresAssignModel = optionalBoolean(value, ["requiresAssignModel", "requires_assign_model"]);
    const maxContext = optionalPositiveNumber(value, ["maxContext", "contextTokenLimit", "context_token_limit"]);
    const maxContextForMaxMode = optionalPositiveNumber(value, ["maxContextForMaxMode", "contextTokenLimitForMaxMode", "context_token_limit_for_max_mode"]);
    const maxOutput = optionalPositiveNumber(value, ["maxOutput", "max_output_tokens"]);
    if (displayName === null || family === null || supportsThinking === null || supportsAgent === null || supportsImages === null || supportsVideo === null || supportsDocuments === null || supportsMaxMode === null || requiresAssignModel === null || maxContext === null || maxContextForMaxMode === null || maxOutput === null)
        return null;
    // cost is optional and persisted from RPC pricing (#32)
    let cost;
    if (Object.hasOwn(value, "cost")) {
        const rawCost = value.cost;
        if (rawCost !== undefined) {
            if (!isPlainRecord(rawCost))
                return null;
            const checkCost = (v) => {
                if (v === undefined)
                    return undefined;
                if (typeof v !== "number" || !Number.isFinite(v) || v < 0)
                    return null;
                return v;
            };
            const rc = rawCost;
            const input = checkCost(rc.input);
            const output = checkCost(rc.output);
            const cacheRead = checkCost(rc.cache_read ?? rc.cacheRead);
            const cacheWrite = checkCost(rc.cache_write ?? rc.cacheWrite);
            if (input === null || output === null || cacheRead === null || cacheWrite === null)
                return null;
            if (input === undefined || output === undefined)
                return null;
            cost = { input: input, output: output };
            if (cacheRead !== undefined)
                cost.cache_read = cacheRead;
            if (cacheWrite !== undefined)
                cost.cache_write = cacheWrite;
        }
    }
    return {
        id: value.id,
        ...(displayName === undefined ? {} : { displayName }),
        ...(family === undefined ? {} : { family }),
        ...(supportsThinking === undefined ? {} : { supportsThinking }),
        ...(supportsAgent === undefined ? {} : { supportsAgent }),
        ...(supportsImages === undefined ? {} : { supportsImages }),
        ...(supportsVideo === undefined ? {} : { supportsVideo }),
        ...(supportsDocuments === undefined ? {} : { supportsDocuments }),
        ...(maxContext === undefined ? {} : { maxContext }),
        ...(maxContextForMaxMode === undefined ? {} : { maxContextForMaxMode }),
        ...(maxOutput === undefined ? {} : { maxOutput }),
        ...(supportsMaxMode === undefined ? {} : { supportsMaxMode }),
        ...(requiresAssignModel ? { requiresAssignModel: true } : {}),
        ...(cost ? { cost } : {}),
        variants: variants,
    };
}
export function normalizeModelCache(value) {
    if (!isPlainRecord(value) || !Array.isArray(value.models))
        return null;
    if (typeof value.fetchedAt !== "number" || !Number.isFinite(value.fetchedAt))
        return null;
    if (value.schemaVersion !== undefined && (!Number.isSafeInteger(value.schemaVersion) || value.schemaVersion < 0))
        return null;
    const models = value.models.map(normalizeModelInfo);
    if (models.some((m) => m === null))
        return null;
    return { models: models, fetchedAt: value.fetchedAt, ...(value.schemaVersion === undefined ? {} : { schemaVersion: value.schemaVersion }) };
}
export function extractDevinVariantParameters(providerOptions) {
    if (!providerOptions || !Object.hasOwn(providerOptions, DEVIN_VARIANT_PARAMETERS_KEY)) {
        return undefined;
    }
    const params = normalizeModelParameterValues(providerOptions[DEVIN_VARIANT_PARAMETERS_KEY]);
    if (!params) {
        throw new DevinVariantSelectionError("is malformed: devinVariantParameters must be a parameter array");
    }
    return params;
}
/** Underscore SCREAMING ids (`MODEL_CLAUDE_4_5_OPUS`) vs kebab (`claude-opus-5`). */
function wireIdStyle(baseId) {
    return baseId.includes("_") && !baseId.includes("-") ? "underscore" : "kebab";
}
/** Peel trailing `-1m` / `_1M` so effort/thinking segments insert *before* the tier. */
function peelContextTierFromWireId(id) {
    const lower = id.toLowerCase();
    for (const tier of ["-1m"]) {
        if (lower.endsWith(tier)) {
            return { stem: id.slice(0, -tier.length), contextSuffix: id.slice(-tier.length) };
        }
        const underscored = tier.replace(/-/g, "_");
        if (underscored !== tier && lower.endsWith(underscored)) {
            return {
                stem: id.slice(0, -underscored.length),
                contextSuffix: id.slice(-underscored.length),
            };
        }
    }
    return { stem: id, contextSuffix: "" };
}
function appendWireSegments(baseId, segments) {
    if (segments.length === 0)
        return baseId;
    // `claude-opus-4-6-1m` + thinking → `claude-opus-4-6-thinking-1m` (tier stays last)
    const { stem, contextSuffix } = peelContextTierFromWireId(baseId);
    const body = wireIdStyle(stem) === "underscore"
        ? `${stem}_${segments.map((s) => s.toUpperCase()).join("_")}`
        : `${stem}-${segments.join("-")}`;
    return body + contextSuffix;
}
/**
 * Reconstruct Devin's flat `model_uid` from an OpenCode base id + variant
 * parameters. Devin has no parameter marketplace — each effort/speed/thinking
 * combo is a distinct uid (`claude-opus-5-medium`, `MODEL_…_THINKING`, …).
 * OpenCode only sees the base id with parameter-only variants.
 *
 * Inverse of `variantNameToParams` in `model-config.ts`.
 * `thinking=false` → bare base (paired non-thinking models have no suffix).
 */
export function wireModelIdFromBaseAndParams(baseId, params) {
    if (!params || params.length === 0)
        return baseId;
    const byId = new Map(params.map((p) => [p.id, p.value]));
    const effort = byId.get("effort");
    const thinking = byId.get("thinking");
    const fast = byId.get("fast") === "true";
    const priority = byId.get("priority") === "true";
    const variant = byId.get("variant");
    const segments = [];
    if (thinking === "false") {
        // Bare / No Thinking — unsuffixed uid, unless effort/fast also present.
    }
    else if (thinking === "true") {
        if (effort)
            segments.push(effort);
        segments.push("thinking");
    }
    else if (effort) {
        segments.push(effort);
    }
    else if (variant) {
        segments.push(variant);
    }
    if (byId.get("lightning") === "true") {
        // lightning inserts before effort in ids like swe-1-7-lightning-medium
        segments.unshift("lightning");
    }
    if (byId.get("slow") === "true")
        segments.push("slow");
    if (byId.get("reasoning") === "true")
        segments.push("reasoning");
    if (fast)
        segments.push("fast");
    if (priority)
        segments.push("priority");
    return appendWireSegments(baseId, segments);
}
/** Canonical key for variant param tuples (order-independent). */
function variantParamsKey(params) {
    return [...params]
        .map((p) => `${p.id}=${p.value}`)
        .sort()
        .join("&");
}
/**
 * Wire-id aliases for opaque Devin uids that cannot be synthesized from
 * base+params (e.g. MODEL_PRIVATE_2 / MODEL_PRIVATE_3 for Sonnet 4.5).
 * Populated by `modelsToConfig` each time the catalog is built.
 */
const wireIdAliases = new Map();
export function clearDevinWireIdAliases() {
    wireIdAliases.clear();
}
/**
 * Last catalog passed to `modelsToConfig`. Stream attachment checks look up
 * live `supportsImages` / video / documents here — static pricing-data caps
 * stay empty and are only a last-resort fallback.
 */
let liveCatalogModels = [];
export function rememberDevinLiveCatalog(models) {
    liveCatalogModels = models;
}
export function lookupDevinLiveModel(id) {
    const needle = id.trim();
    if (!needle)
        return undefined;
    return liveCatalogModels.find((m) => m.id === needle);
}
export function clearDevinLiveCatalog() {
    liveCatalogModels = [];
}
const assignModelUids = new Set();
export function clearDevinAssignModels() {
    assignModelUids.clear();
}
export function registerDevinAssignModel(wireId) {
    const id = wireId.trim();
    if (id)
        assignModelUids.add(id);
}
export function modelRequiresAssignModel(wireId) {
    if (!wireId)
        return false;
    return assignModelUids.has(wireId);
}
/**
 * Cascade catalog rules:
 * - `subagent-default` is a Task wire token, not a picker model.
 * - Display slots 4 (quick-review) and 6 (internal-default) stay hidden.
 * - A router flag with harness uids is a composite pairing. Omit it; the
 *   server rejects the composite uid and the lead is not remapped here.
 * - A router flag with an empty harness list (`adaptive`) needs AssignModel.
 */
export function catalogDisposition(input) {
    if (input.modelUid === "subagent-default")
        return "subagent";
    if (input.displayOption !== undefined && INTERNAL_DISPLAY_SLOTS.has(input.displayOption))
        return "internal";
    const harness = (input.harnessUids ?? []).map((uid) => uid.trim()).filter(Boolean);
    const isRouter = input.displayOption === DISPLAY_MODEL_ROUTER || input.isModelRouter === true;
    if (isRouter && harness.length > 0)
        return "fusion";
    if (input.disabled && !input.showDisabled)
        return "disabled";
    if (isRouter)
        return "assign-router";
    return "chat";
}
const CLI_DISCOVERY_RPCS = [
    "exa.api_server_pb.ApiServerService/GetCliModelConfigs",
    "exa.api_server_pb.ApiServerService/GetCascadeModelConfigs",
    "exa.seat_management_pb.SeatManagementService/GetUserStatus",
    "exa.api_server_pb.ApiServerService/GetUserStatus",
];
const DESKTOP_DISCOVERY_RPCS = [
    "exa.api_server_pb.ApiServerService/GetCascadeModelConfigs",
    "exa.api_server_pb.ApiServerService/GetCliModelConfigs",
    "exa.seat_management_pb.SeatManagementService/GetUserStatus",
    "exa.api_server_pb.ApiServerService/GetUserStatus",
];
export function discoveryRpcOrder(identity = resolveClientIdentity()) {
    return identity === "cli" ? CLI_DISCOVERY_RPCS : DESKTOP_DISCOVERY_RPCS;
}
export function registerDevinWireIdAlias(baseId, params, wireId) {
    wireIdAliases.set(`${baseId}\0${variantParamsKey(params)}`, wireId);
}
export function lookupDevinWireIdAlias(baseId, params) {
    return wireIdAliases.get(`${baseId}\0${variantParamsKey(params ?? [])}`);
}
export function resolveDevinWireModelId(providerOptions, fallback, params) {
    // Explicit override kept for back-compat / debugging only — catalog no longer emits it.
    const value = providerOptions?.[DEVIN_WIRE_MODEL_ID_KEY];
    if (typeof value === "string" && value.trim())
        return value;
    if (modelRequiresAssignModel(fallback))
        return fallback;
    let picked = params;
    if (picked === undefined &&
        providerOptions &&
        Object.hasOwn(providerOptions, DEVIN_VARIANT_PARAMETERS_KEY)) {
        const normalized = normalizeModelParameterValues(providerOptions[DEVIN_VARIANT_PARAMETERS_KEY]);
        if (normalized)
            picked = normalized;
    }
    // Opaque PRIVATE_* (and any future non-synthesizable) mappings win over suffix synthesis.
    const alias = lookupDevinWireIdAlias(fallback, picked);
    if (alias)
        return alias;
    const synthesized = wireModelIdFromBaseAndParams(fallback, picked);
    if (synthesized !== fallback)
        return synthesized;
    // Bare display id (no variant params, or params that add no suffix).
    // The catalog default is the empty-params alias registered by modelsToConfig
    // (lowest effort / No Thinking). Return that wire uid — it may be opaque.
    // Never invent `${base}-medium`: that disagrees with the picker and misses
    // PRIVATE_* aliases. Unknown ids with an empty alias table pass through.
    const catalogDefault = lookupDevinWireIdAlias(fallback, []);
    if (catalogDefault)
        return catalogDefault;
    const mediumAlias = lookupDevinWireIdAlias(fallback, [{ id: "effort", value: "medium" }]);
    if (mediumAlias)
        return mediumAlias;
    return synthesized;
}
export function cacheFilePath(cacheDir) {
    return path.join(cacheDir, MODEL_CACHE_FILE);
}
export async function readCache(cacheDir) {
    const filePath = cacheFilePath(cacheDir);
    try {
        const data = await readFile(filePath, "utf-8");
        return normalizeModelCache(JSON.parse(data));
    }
    catch {
        return null;
    }
}
export function isCacheFresh(cache, ttlMs = MODEL_CACHE_TTL_MS) {
    if (cache.schemaVersion !== MODEL_CACHE_SCHEMA_VERSION)
        return false;
    // Empty caches are never "fresh" — a failed discovery must not lock the
    // picker empty for the full TTL (schema bumps previously did this).
    if (!cache.models.length)
        return false;
    return Date.now() - cache.fetchedAt < ttlMs;
}
async function writeCache(cacheDir, models) {
    if (!models.length) {
        throw new Error("Refusing to write an empty Devin model cache");
    }
    const normalized = normalizeModelCache({ models, fetchedAt: Date.now(), schemaVersion: MODEL_CACHE_SCHEMA_VERSION });
    if (!normalized)
        throw new Error("Refusing to write an invalid Devin model cache");
    const filePath = cacheFilePath(cacheDir);
    const directory = path.dirname(filePath);
    const tempPath = path.join(directory, `.${MODEL_CACHE_FILE}.${process.pid}.${crypto.randomUUID()}.tmp`);
    await mkdir(directory, { recursive: true });
    try {
        await writeFile(tempPath, JSON.stringify(normalized, null, 2), "utf-8");
        await rename(tempPath, filePath);
    }
    finally {
        await unlink(tempPath).catch(() => { });
    }
}
export async function writeCacheDirect(cacheDir, cache) {
    const normalized = normalizeModelCache(cache);
    if (!normalized)
        throw new Error("Refusing to write an invalid Devin model cache");
    const filePath = cacheFilePath(cacheDir);
    const directory = path.dirname(filePath);
    const tempPath = path.join(directory, `.${MODEL_CACHE_FILE}.${process.pid}.${crypto.randomUUID()}.tmp`);
    await mkdir(directory, { recursive: true });
    try {
        await writeFile(tempPath, JSON.stringify(normalized, null, 2), "utf-8");
        await rename(tempPath, filePath);
    }
    finally {
        await unlink(tempPath).catch(() => { });
    }
}
export function isCacheFreshWithTtl(cache, ttlMs = MODEL_CACHE_TTL_MS) {
    return isCacheFresh(cache, ttlMs);
}
// ── Fetch + cache orchestration ──
async function fetchDevinModels(accessToken, opts = {}) {
    const mintHost = cascadeMintHost(opts.baseURL);
    let customApiServerUrl;
    try {
        const auth = await getCachedUserAuth(accessToken, mintHost, opts.signal);
        customApiServerUrl = auth.customApiServerUrl;
    }
    catch { }
    const base = resolveCascadeApiBase({ configured: opts.baseURL, customApiServerUrl });
    const identity = resolveClientIdentity();
    const sessionId = crypto.randomUUID();
    const requestId = BigInt(Date.now());
    const triggerId = crypto.randomUUID();
    const metaInput = { apiKey: accessToken, sessionId, requestId, triggerId };
    const cliMeta = encodeMessage(1, buildCliMetadata(metaInput));
    const discoveryMeta = encodeMessage(1, buildDiscoveryMetadata(metaInput));
    const desktopMeta = encodeMessage(1, buildWindsurfMetadata(metaInput));
    const headers = {
        "Content-Type": "application/proto",
        "Connect-Protocol-Version": "1",
        Accept: "*/*",
        Authorization: `Bearer ${accessToken}`,
    };
    if (identity === "cli")
        headers["User-Agent"] = CLI_USER_AGENT;
    const tryFetch = async (path, body) => {
        const url = `${base}/${path}`;
        try {
            const res = await fetch(url, {
                method: "POST",
                headers,
                body: body,
                signal: opts.signal,
            });
            if (!res.ok) {
                trace(`${path} HTTP ${res.status}`);
                return null;
            }
            let buf = new Uint8Array(await res.arrayBuffer());
            if (buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
                try {
                    buf = zlib.gunzipSync(buf);
                }
                catch { /* keep raw */ }
            }
            else {
                const enc = res.headers.get("content-encoding");
                if (enc?.includes("gzip")) {
                    try {
                        buf = zlib.gunzipSync(buf);
                    }
                    catch { }
                }
            }
            return buf;
        }
        catch (e) {
            trace(`${path} failed: ${e.message}`);
            return null;
        }
    };
    const candidates = discoveryRpcOrder(identity).map((path) => ({
        path,
        parser: path.includes("GetUserStatus") ? parseModelsFromUserStatus : parseCascadeModelConfigs,
    }));
    let best = [];
    for (const c of candidates) {
        const body = identity === "cli"
            ? (c.path.includes("GetCliModelConfigs") ? discoveryMeta : cliMeta)
            : desktopMeta;
        const buf = await tryFetch(c.path, body);
        if (!buf || buf.length < 10)
            continue;
        const models = c.parser(buf);
        trace(`${c.path} -> ${models.length} models`);
        if (models.length > best.length)
            best = models;
    }
    return best;
}
const refreshesByDirectory = new Map();
/** Short, non-reversible scope so two accounts sharing a cache dir do not share one refresh. */
export function modelRefreshAccountKey(accessToken) {
    // codeql[js/insufficient-password-hash] -- The token is a high-entropy JWT/API key,
    // and this digest is only an ephemeral in-memory dedup scope, never a password verifier.
    return createHash("sha256").update(accessToken).digest("hex").slice(0, 16);
}
export async function refreshModelCache(cacheDir, fetcher, options = {}) {
    const key = options.accountKey
        ? `${path.resolve(cacheDir)}\0${options.accountKey}`
        : path.resolve(cacheDir);
    const existing = refreshesByDirectory.get(key);
    if (existing) {
        if (!options.forceAfterInflight)
            return existing;
        await existing.catch(() => { });
    }
    const refresh = (async () => {
        const models = await fetcher();
        if (!models.length) {
            throw new Error("Devin model discovery returned 0 models");
        }
        await writeCache(cacheDir, models);
        return models;
    })();
    refreshesByDirectory.set(key, refresh);
    try {
        return await refresh;
    }
    finally {
        if (refreshesByDirectory.get(key) === refresh)
            refreshesByDirectory.delete(key);
    }
}
export async function fetchModels(accessToken, opts = {}) {
    return fetchDevinModels(accessToken, opts);
}
/**
 * Fetch live model list with stale-while-revalidate and deduplication.
 * Fresh cache → serve immediately + background refresh; stale cache → try
 * refresh and serve stale on failure; no cache → must fetch.
 */
export async function discoverModels(accessToken, cacheDir, opts = {}) {
    const { forceRefresh = false, ...fetchOptions } = opts;
    const cached = await readCache(cacheDir);
    const fetcher = () => fetchDevinModels(accessToken, fetchOptions);
    const refresh = () => refreshModelCache(cacheDir, fetcher, {
        forceAfterInflight: forceRefresh,
        accountKey: modelRefreshAccountKey(accessToken),
    });
    // Fresh → serve immediately, refresh in background (fire-and-forget)
    if (!forceRefresh && cached && isCacheFresh(cached)) {
        void refresh().catch(() => { });
        trace(`discoverModels: serving fresh cache ${cached.models.length} models, background refresh started`);
        return cached.models;
    }
    // Stale but present → try refresh, fall back to stale on failure
    if (cached) {
        try {
            const models = await refresh();
            trace(`discoverModels: refreshed stale cache -> ${models.length} models`);
            return models;
        }
        catch (e) {
            if (forceRefresh)
                throw e;
            trace(`discoverModels: refresh failed, serving stale ${cached.models.length} models: ${e.message}`);
            return cached.models;
        }
    }
    // No cache → must fetch (throws on failure)
    const models = await refresh();
    trace(`discoverModels: initial fetch -> ${models.length} models`);
    return models;
}
function shouldShowDisabledForDebug() {
    const v = process.env.DEVIN_PROVIDER_SHOW_DISABLED;
    return v === "1" || v === "true";
}
function f32FromBytes(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return view.getFloat32(0, true);
}
export function parseCascadeModelConfigs(buf, skipped) {
    const models = [];
    const seen = new Set();
    const showDisabled = shouldShowDisabledForDebug();
    for (const f of iterFields(buf)) {
        if (f.num !== 1 || f.wire !== 2 || !(f.value instanceof Uint8Array))
            continue;
        let label = "";
        let modelUid = "";
        let disabled = false;
        let supportsImages;
        let supportsVideo;
        let supportsDocuments;
        let supportsThinkingFromFeatures;
        let maxContext;
        let maxOutput;
        let family;
        let displayOption;
        let isModelRouter = false;
        const harnessUids = [];
        let modelInfoBytes;
        let familyBytes;
        const pricingEntries = [];
        for (const sf of iterFields(f.value)) {
            if (sf.num === 1 && sf.wire === 2 && sf.value instanceof Uint8Array)
                label = new TextDecoder().decode(sf.value).trim();
            else if (sf.num === 4 && sf.wire === 0)
                disabled = sf.value === 1n || sf.value === 1;
            else if (sf.num === 5 && sf.wire === 0)
                supportsImages = sf.value === 1n || sf.value === 1;
            else if (sf.num === 18 && sf.wire === 0) {
                const n = Number(sf.value);
                if (Number.isSafeInteger(n) && n > 0)
                    maxContext = n;
            }
            else if (sf.num === 22 && sf.wire === 2 && sf.value instanceof Uint8Array)
                modelUid = new TextDecoder().decode(sf.value).trim();
            else if (sf.num === 23 && sf.wire === 2 && sf.value instanceof Uint8Array)
                modelInfoBytes = sf.value;
            else if (sf.num === 30 && sf.wire === 2 && sf.value instanceof Uint8Array)
                familyBytes = sf.value;
            else if (sf.num === 32 && sf.wire === 2 && sf.value instanceof Uint8Array) {
                // Pricing entry: #32 repeated 3x per model (Input, Cached input, Output)
                // Each entry has #1 name, #2 price (fixed32 float), #3 "1M tokens"
                let name = "";
                let price;
                for (const pf of iterFields(sf.value)) {
                    if (pf.num === 1 && pf.wire === 2 && pf.value instanceof Uint8Array)
                        name = new TextDecoder().decode(pf.value).trim();
                    else if (pf.num === 2 && pf.wire === 5 && pf.value instanceof Uint8Array && price === undefined) {
                        try {
                            price = f32FromBytes(pf.value);
                        }
                        catch { }
                    }
                }
                if (name && price !== undefined && Number.isFinite(price))
                    pricingEntries.push({ name, price });
            }
        }
        // Enrich from model_info (#23) when available
        if (modelInfoBytes) {
            for (const mf of iterFields(modelInfoBytes)) {
                if (mf.num === 4 && mf.wire === 0) {
                    const n = Number(mf.value);
                    if (Number.isSafeInteger(n) && n > 0 && maxContext === undefined)
                        maxContext = n;
                }
                else if (mf.num === 13 && mf.wire === 0) {
                    const n = Number(mf.value);
                    if (Number.isSafeInteger(n) && n > 0)
                        maxOutput = n;
                }
                else if (mf.num === 20 && mf.wire === 2 && mf.value instanceof Uint8Array) {
                    const harness = new TextDecoder().decode(mf.value).trim();
                    if (harness)
                        harnessUids.push(harness);
                }
                else if (mf.num === 22 && mf.wire === 0) {
                    displayOption = Number(mf.value);
                }
                else if (mf.num === 25 && mf.wire === 0) {
                    isModelRouter = mf.value === 1n || mf.value === 1;
                }
                else if (mf.num === 8 && mf.wire === 2 && mf.value instanceof Uint8Array) {
                    // model_name as fallback family hint
                    if (!family) {
                        const maybe = new TextDecoder().decode(mf.value).trim();
                        if (maybe)
                            family = maybe.split("/")[0];
                    }
                }
                else if (mf.num === 6 && mf.wire === 2 && mf.value instanceof Uint8Array) {
                    // ModelFeatures — images #11, thinking #15, video #27, documents #29
                    for (const feat of iterFields(mf.value)) {
                        if (feat.wire !== 0)
                            continue;
                        const on = feat.value === 1n || feat.value === 1;
                        if (feat.num === 11 && supportsImages === undefined)
                            supportsImages = on;
                        else if (feat.num === 15)
                            supportsThinkingFromFeatures = on;
                        else if (feat.num === 27)
                            supportsVideo = on;
                        else if (feat.num === 29)
                            supportsDocuments = on;
                    }
                }
            }
        }
        if (familyBytes) {
            for (const ff of iterFields(familyBytes)) {
                if (ff.num === 1 && ff.wire === 2 && ff.value instanceof Uint8Array) {
                    const fam = new TextDecoder().decode(ff.value).trim();
                    if (fam)
                        family = fam;
                    break;
                }
            }
        }
        if (!modelUid || seen.has(modelUid))
            continue;
        const disposition = catalogDisposition({
            modelUid,
            disabled,
            displayOption,
            isModelRouter,
            harnessUids,
            showDisabled,
        });
        if (disposition === "subagent" || disposition === "disabled" || disposition === "internal" || disposition === "fusion") {
            skipped?.add(modelUid);
        }
        if (disposition === "subagent") {
            trace("skip wire uid subagent-default (not a chat model)");
            continue;
        }
        if (disposition === "disabled") {
            trace(`skip disabled ${modelUid}`);
            continue;
        }
        if (disposition === "internal" || disposition === "fusion") {
            trace(`skip ${modelUid} (${disposition})`);
            continue;
        }
        {
            seen.add(modelUid);
            // Infer supportsThinking from label/uid or ModelFeatures.#15
            const supportsThinking = supportsThinkingFromFeatures
                ?? (/thinking/i.test(label) || /thinking/i.test(modelUid));
            const displayName = label || modelUid;
            const info = { id: modelUid, displayName, variants: [] };
            if (family)
                info.family = family;
            if (supportsImages !== undefined)
                info.supportsImages = supportsImages;
            if (supportsVideo !== undefined)
                info.supportsVideo = supportsVideo;
            if (supportsDocuments !== undefined)
                info.supportsDocuments = supportsDocuments;
            if (supportsThinking)
                info.supportsThinking = true;
            if (disposition === "assign-router")
                info.requiresAssignModel = true;
            // All Devin models support tool calling via Cascade
            info.supportsAgent = true;
            if (maxContext !== undefined)
                info.maxContext = maxContext;
            if (maxOutput !== undefined)
                info.maxOutput = maxOutput;
            // Pricing from #32 repeated entries (Input, Cached input, Output) — per 1M tokens
            if (pricingEntries.length > 0) {
                const find = (name) => pricingEntries.find(p => p.name.toLowerCase() === name.toLowerCase())?.price;
                const input = find("Input");
                const cached = find("Cached input");
                const output = find("Output");
                if (input !== undefined && output !== undefined) {
                    info.cost = { input, output };
                    if (cached !== undefined)
                        info.cost.cache_read = cached;
                    // cache_write not separately priced in this RPC; use cached price as fallback
                    if (cached !== undefined)
                        info.cost.cache_write = cached;
                }
            }
            if (disabled && showDisabled)
                trace(`including disabled ${modelUid} (DEVIN_PROVIDER_SHOW_DISABLED=1)`);
            models.push(info);
        }
    }
    return models;
}
function parseModelsFromUserStatus(buf) {
    const models = [];
    // Response shape: GetUserStatusResponse { #1 user_status, #2 plan_info }
    // user_status at #1 contains #33 cascade_model_config_data → client_model_configs
    const seen = new Set();
    const showDisabled = shouldShowDisabledForDebug();
    const scan = (b, depth = 0) => {
        if (depth > 6)
            return;
        for (const f of iterFields(b)) {
            if (f.wire === 2 && f.value instanceof Uint8Array) {
                const bytes = f.value;
                // Use cascade parser on any blob that looks like repeated field 1
                const skipped = new Set();
                const sub = parseCascadeModelConfigs(bytes, skipped);
                for (const m of sub)
                    if (!seen.has(m.id)) {
                        seen.add(m.id);
                        models.push(m);
                    }
                for (const id of skipped)
                    seen.add(id);
                // Fallback brute for GetUserStatus nested encoding — respect disabled
                for (const inner of iterFields(bytes)) {
                    if (inner.num === 22 && inner.wire === 2 && inner.value instanceof Uint8Array) {
                        const uid = new TextDecoder().decode(inner.value).trim();
                        if (uid && !seen.has(uid) && /^[a-z0-9._\-]+$/i.test(uid) && uid.length >= 3 && uid.length <= 128) {
                            let disabled = false;
                            for (const sf of iterFields(bytes))
                                if (sf.num === 4 && sf.wire === 0)
                                    disabled = sf.value === 1n;
                            if (disabled && !showDisabled) {
                                trace(`skip disabled ${uid} (brute)`);
                                continue;
                            }
                            seen.add(uid);
                            let label;
                            for (const lf of iterFields(bytes)) {
                                if (lf.num === 1 && lf.wire === 2 && lf.value instanceof Uint8Array) {
                                    label = new TextDecoder().decode(lf.value).trim();
                                    break;
                                }
                            }
                            const displayName = label || uid;
                            if (disabled && showDisabled)
                                trace(`including disabled ${uid} (brute, DEVIN_PROVIDER_SHOW_DISABLED=1)`);
                            models.push({ id: uid, displayName, variants: [] });
                        }
                    }
                }
                scan(bytes, depth + 1);
            }
        }
    };
    scan(buf);
    return models;
}
