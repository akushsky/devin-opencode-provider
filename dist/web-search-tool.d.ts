import { executeOpenCodeWebSearch } from "./web-tools.js";
type ZodLike = {
    describe: (text: string) => ZodLike;
    optional: () => ZodLike;
    int: () => ZodLike;
    min: (value: number) => ZodLike;
    max: (value: number) => ZodLike;
    positive: () => ZodLike;
};
type ToolSchema = {
    string: () => ZodLike;
    number: () => ZodLike;
    enum: (values: readonly string[]) => ZodLike;
};
type ToolFactory = {
    tool: (input: Record<string, unknown>) => Record<string, unknown>;
    schema: ToolSchema;
};
/** True when `tool.schema` can build the classic web-search args. */
export declare function isClassicToolSchema(schema: unknown): schema is ToolSchema;
/**
 * Accept `tool` as a function-with-schema, or a default-export wrapper.
 * Anything else (missing chain methods, a bare object) is not a factory.
 */
export declare function classicToolFactoryFromModule(module: unknown): ToolFactory | undefined;
/** Build the classic OpenCode web-search tool with the host's own Zod helper. */
export declare function createOpenCodeWebSearchTool(factory: ToolFactory): Record<string, unknown>;
/**
 * Host-neutral JSON-schema fallback when the classic helper is unavailable.
 * OpenCode's legacy schema adapter marks every listed property required, so
 * expose only the genuinely required query rather than turning four optional
 * tuning fields into mandatory inputs.
 */
export declare const openCodeWebSearchTool: {
    description: string;
    args: {
        query: {
            type: string;
            description: string;
        };
    };
    execute: typeof executeOpenCodeWebSearch;
};
export type { ToolFactory as OpenCodeToolFactory };
export declare function createOpenCodeWebSearchToolFromPlugin(pluginModule: unknown): Record<string, unknown>;
export declare function loadClassicTools(options?: {
    importModule?: (specifier: string) => Promise<unknown>;
    configDirs?: string[];
}): Promise<{
    webSearch: Record<string, unknown>;
}>;
