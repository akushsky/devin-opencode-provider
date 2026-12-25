import { DEVIN_MODEL_CAPABILITIES, DEVIN_MODEL_CONTEXTS } from "./pricing-data.js";
export function getDocumentedDevinModelContext(modelId) {
    const context = DEVIN_MODEL_CONTEXTS[modelId];
    return context ? { ...context } : undefined;
}
export function getDocumentedDevinModelCapabilities(modelId) {
    const capabilities = DEVIN_MODEL_CAPABILITIES[modelId];
    return capabilities ? { ...capabilities } : undefined;
}
export function resolveDevinModelSupportsImages(modelId, availableModelsValue) {
    return availableModelsValue ?? getDocumentedDevinModelCapabilities(modelId)?.supportsImages ?? false;
}
export function resolveDevinModelSupportsVideo(modelId, availableModelsValue) {
    return availableModelsValue
        ?? getDocumentedDevinModelCapabilities(modelId)?.supportsVideo
        ?? resolveDevinModelSupportsImages(modelId, undefined);
}
export function resolveDevinModelSupportsDocuments(modelId, availableModelsValue) {
    // Prefer live ModelFeatures; otherwise allow docs whenever images work (OpenCode attach UX).
    return availableModelsValue
        ?? getDocumentedDevinModelCapabilities(modelId)?.supportsDocuments
        ?? resolveDevinModelSupportsImages(modelId, undefined);
}
