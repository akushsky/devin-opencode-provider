import { DEVIN_PROVIDER_ID } from "./shared.js";
import { createSdk, isDevinPackage } from "./plugin-core.js";
function define(plugin) {
    return plugin;
}
const plugin = define({
    id: "devin.provider",
    setup: async (ctx) => {
        await ctx.aisdk.sdk((event) => {
            if (event.sdk)
                return;
            if (!isDevinPackage(event.package, event.model.providerID))
                return;
            event.sdk = createSdk({
                name: event.model.providerID || DEVIN_PROVIDER_ID,
                ...event.options,
            });
        });
        await ctx.aisdk.language((event) => {
            if (event.model.providerID !== DEVIN_PROVIDER_ID)
                return;
            if (event.language)
                return;
            if (typeof event.sdk?.languageModel !== "function")
                return;
            event.language = event.sdk.languageModel(event.model.api.id);
        });
    },
});
export default plugin;
