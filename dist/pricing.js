/**
 * Devin model token pricing for OpenCode cost reporting.
 * Applies the generated Devin model-cost table to OpenCode model entries.
 * Rates come from Devin's public docs when available; generated data lives in
 * `pricing-data.ts`. Unknown models get no `cost`.
 */
import { DEVIN_MODEL_COSTS } from "./pricing-data.js";
export const DEVIN_UNPRICED_MODEL_IDS = [];
const UNPRICED = new Set(DEVIN_UNPRICED_MODEL_IDS);
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isNonNegativeFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0;
}
function collectCostValidationErrors(value, path, errors) {
    if (!isRecord(value)) {
        errors.push(`${path} must be an object`);
        return;
    }
    if (!isNonNegativeFiniteNumber(value.input))
        errors.push(`${path}.input must be a non-negative finite number`);
    if (!isNonNegativeFiniteNumber(value.output))
        errors.push(`${path}.output must be a non-negative finite number`);
    if (value.cache_read !== undefined && !isNonNegativeFiniteNumber(value.cache_read))
        errors.push(`${path}.cache_read must be a non-negative finite number`);
    if (value.cache_write !== undefined && !isNonNegativeFiniteNumber(value.cache_write))
        errors.push(`${path}.cache_write must be a non-negative finite number`);
    if (value.context_over_200k !== undefined)
        collectCostValidationErrors(value.context_over_200k, `${path}.context_over_200k`, errors);
}
export function validateOpenCodeModelCost(value, path = "cost") {
    const errors = [];
    collectCostValidationErrors(value, path, errors);
    return { valid: errors.length === 0, errors };
}
export function isOpenCodeModelCost(value) {
    return validateOpenCodeModelCost(value).valid;
}
export function wireModelIdForPricing(modelId) {
    const match = /^(.*)-1m(?:-(\d+))?$/.exec(modelId);
    if (!match)
        return { baseId: modelId, longContextEntry: false };
    return { baseId: match[1], longContextEntry: true };
}
function asMutableCost(value) {
    const copy = { input: value.input, output: value.output };
    if (value.cache_read !== undefined)
        copy.cache_read = value.cache_read;
    if (value.cache_write !== undefined)
        copy.cache_write = value.cache_write;
    if (value.context_over_200k)
        copy.context_over_200k = asMutableCost(value.context_over_200k);
    return copy;
}
export function getDevinModelCost(modelId) {
    const { baseId } = wireModelIdForPricing(modelId);
    const found = DEVIN_MODEL_COSTS[baseId];
    if (!found)
        return undefined;
    return asMutableCost(found);
}
export function applyDevinModelCost(modelId, entry) {
    const modelCost = getDevinModelCost(modelId);
    if (!modelCost)
        return entry;
    return { ...entry, cost: modelCost };
}
export function toOpenCode2Costs(cost) {
    if (!cost)
        return [];
    const out = [{ input: cost.input, output: cost.output, cache: { read: cost.cache_read ?? 0, write: cost.cache_write ?? 0 } }];
    if (cost.context_over_200k)
        out.push({ tier: { type: "context", size: 200_000 }, input: cost.context_over_200k.input, output: cost.context_over_200k.output, cache: { read: cost.context_over_200k.cache_read ?? 0, write: cost.context_over_200k.cache_write ?? 0 } });
    return out;
}
export function checkDevinPricingCoverage(modelIds) {
    const priced = [];
    const missing = [];
    for (const modelId of modelIds) {
        const { baseId } = wireModelIdForPricing(modelId);
        if (UNPRICED.has(baseId) || getDevinModelCost(modelId))
            priced.push(modelId);
        else
            missing.push(modelId);
    }
    return { priced, missing };
}
