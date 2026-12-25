import { DEVIN_PROVIDER_ID, PRIMARY_PROVIDER_ID, WINDSURF_API_HOST } from "./shared.js";
import { createDevinLanguageModel } from "./language-model.js";
import { setHostCacheDirOverride } from "./context/paths.js";
export function createSdk(options) {
    if (options.cacheDir)
        setHostCacheDirOverride(options.cacheDir);
    const providerId = options.name || PRIMARY_PROVIDER_ID;
    return {
        languageModel(modelId) {
            return createDevinLanguageModel(modelId, providerId, options);
        },
    };
}
export function isDevinPackage(pkg, providerID) {
    if (providerID === DEVIN_PROVIDER_ID || providerID === "windsurf" || providerID === "cognition")
        return true;
    return pkg.includes("devin-opencode-provider") || /devin-opencode-provider[/\\]dist[/\\]index\.js/.test(pkg);
}
export function devinApiBaseURL() {
    return process.env.DEVIN_API_BASE_URL ?? process.env.WINDSURF_API_BASE_URL ?? `https://${WINDSURF_API_HOST}`;
}
export function devinApiKey() {
    return process.env.DEVIN_API_KEY ?? process.env.WINDSURF_API_KEY;
}
