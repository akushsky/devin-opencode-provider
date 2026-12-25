import path from "node:path";
import { pathToFileURL } from "node:url";
import { opencodeGlobalConfigDirs } from "./context/paths.js";
import { executeOpenCodeWebSearch } from "./web-tools.js";
function hasFunctions(value, names) {
    if (!value || typeof value !== "object")
        return false;
    const record = value;
    return names.every((name) => typeof record[name] === "function");
}
/** True when `tool.schema` can build the classic web-search args. */
export function isClassicToolSchema(schema) {
    if (!schema || typeof schema !== "object")
        return false;
    const record = schema;
    if (typeof record.string !== "function" || typeof record.number !== "function" || typeof record.enum !== "function") {
        return false;
    }
    try {
        // Check each builder's own chain. Zod strings do not implement `.int()`.
        return hasFunctions(record.string(), ["describe"])
            && hasFunctions(record.number(), ["int", "min", "max", "optional", "positive"])
            && hasFunctions(record.enum(["auto"]), ["optional"]);
    }
    catch {
        return false;
    }
}
/**
 * Accept `tool` as a function-with-schema, or a default-export wrapper.
 * Anything else (missing chain methods, a bare object) is not a factory.
 */
export function classicToolFactoryFromModule(module) {
    const records = [];
    if (module && (typeof module === "object" || typeof module === "function"))
        records.push(module);
    if (module && typeof module === "object" && "default" in module) {
        const exported = module.default;
        if (exported && (typeof exported === "object" || typeof exported === "function"))
            records.push(exported);
    }
    for (const record of records) {
        if (!record || (typeof record !== "object" && typeof record !== "function"))
            continue;
        const tool = record.tool;
        if (typeof tool !== "function")
            continue;
        const schema = tool.schema;
        if (!isClassicToolSchema(schema))
            continue;
        return {
            tool: tool,
            schema,
        };
    }
    return undefined;
}
/** Build the classic OpenCode web-search tool with the host's own Zod helper. */
export function createOpenCodeWebSearchTool(factory) {
    const schema = factory.schema;
    return factory.tool({
        description: "Search the web for current information using OpenCode's web search backend.",
        args: {
            query: schema.string().describe("Web search query"),
            numResults: schema.number().int().min(1).max(20).optional(),
            livecrawl: schema.enum(["fallback", "preferred"]).optional(),
            type: schema.enum(["auto", "fast", "deep"]).optional(),
            contextMaxCharacters: schema.number().int().positive().optional(),
        },
        execute: executeOpenCodeWebSearch,
    });
}
/**
 * Host-neutral JSON-schema fallback when the classic helper is unavailable.
 * OpenCode's legacy schema adapter marks every listed property required, so
 * expose only the genuinely required query rather than turning four optional
 * tuning fields into mandatory inputs.
 */
export const openCodeWebSearchTool = {
    description: "Search the web for current information using OpenCode's web search backend.",
    args: {
        query: { type: "string", description: "Web search query" },
    },
    execute: executeOpenCodeWebSearch,
};
export function createOpenCodeWebSearchToolFromPlugin(pluginModule) {
    const factory = classicToolFactoryFromModule(pluginModule);
    if (!factory)
        throw new Error("OpenCode plugin module did not provide tool.schema");
    return createOpenCodeWebSearchTool(factory);
}
export async function loadClassicTools(options = {}) {
    const configDir = options.configDirs?.[0] ?? opencodeGlobalConfigDirs()[0];
    const candidates = [
        ...(configDir
            ? [path.join(configDir, "node_modules", "@opencode-ai", "plugin", "dist", "index.js")]
            : []),
        "@opencode-ai/plugin",
    ];
    const importModule = options.importModule ?? ((specifier) => import(specifier));
    for (const candidate of candidates) {
        try {
            const specifier = path.win32.isAbsolute(candidate) && !path.isAbsolute(candidate)
                ? new URL(`file:///${candidate.replaceAll("\\", "/")}`).href
                : path.isAbsolute(candidate)
                    ? pathToFileURL(candidate).href
                    : candidate;
            const module = await importModule(specifier);
            const factory = classicToolFactoryFromModule(module);
            if (!factory)
                continue;
            return { webSearch: createOpenCodeWebSearchTool(factory) };
        }
        catch {
            // Try the next host-owned/normal resolution location.
        }
    }
    return { webSearch: openCodeWebSearchTool };
}
