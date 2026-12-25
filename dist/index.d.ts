import { DevinPlugin } from "./plugin.js";
export type CreateDevinOptions = {
    name?: string;
    accessToken?: string;
    apiKey?: string;
    /** Windsurf/Devin API base — defaults to https://server.codeium.com */
    apiBaseURL?: string;
    headers?: Record<string, string>;
    /** Explicit cache dir override */
    cacheDir?: string;
    /** Optional workspace root */
    workspaceRoot?: string;
};
export declare function createDevin(options: CreateDevinOptions): import("./plugin-core.js").DevinSdk;
export { DevinPlugin };
export default DevinPlugin;
