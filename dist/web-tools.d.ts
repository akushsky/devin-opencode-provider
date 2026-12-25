type ToolContext = {
    ask: (input: {
        permission: string;
        patterns: string[];
        always: string[];
        metadata: Record<string, unknown>;
    }) => Promise<void>;
    abort?: AbortSignal;
};
type ToolResult = {
    title?: string;
    output: string;
    metadata?: Record<string, unknown>;
};
export type OpenCodeWebSearchArgs = {
    query: string;
    numResults?: number;
    livecrawl?: "fallback" | "preferred";
    type?: "auto" | "fast" | "deep";
    contextMaxCharacters?: number;
};
/** Reject non-http(s) results (`javascript:`, `data:`, relative paths). */
export declare function normalizeWebSearchUrl(value: string): string | undefined;
/**
 * Runtime check for host tool input. Schema types are not enforced once a
 * model or a 2.0 provider calls the search path directly.
 */
export declare function normalizeOpenCodeWebSearchArgs(input: unknown): OpenCodeWebSearchArgs;
export declare function parseOpenCodeWebSearchResponse(raw: string): string | undefined;
/**
 * Raw Exa web-search call: no host tool context, no permission prompt.
 *
 * Split out so both the classic plugin's `custom_websearch` tool and the
 * OpenCode 2.0 plugin's websearch provider share one implementation — 2.0's
 * ToolContext has no `ask`, permissions being handled by the host instead.
 */
export type OpenCode2WebSearchResult = {
    url: string;
    title?: string;
    content?: string;
    time: {
        published?: number;
    };
};
/**
 * Turn an Exa MCP text blob into OpenCode 2.0 `websearch` results
 * (`{ url, title?, content?, time }`). Unknown shapes yield an empty list.
 */
export declare function parseExaWebSearchResults(raw: unknown): OpenCode2WebSearchResult[];
export declare function fetchOpenCodeWebSearchText(args: unknown, signal: AbortSignal | undefined, fetchImpl?: typeof fetch): Promise<string>;
export declare function executeOpenCodeWebSearch(args: unknown, context: ToolContext, fetchImpl?: typeof fetch): Promise<ToolResult>;
export {};
