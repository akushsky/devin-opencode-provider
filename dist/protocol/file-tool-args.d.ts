/**
 * Normalize Devin file-tool arguments onto the host schema.
 *
 * OpenCode 1.x (`packages/opencode` read/edit/write) requires `filePath`.
 * OpenCode 2.0 / core tools require `path`. Devin natively emits `filePath`
 * (and sometimes `file_path` / `filename`). A previous normalizer always
 * rewrote to `path` and *deleted* `filePath`, which OpenCode 1.x rejects as
 * `SchemaError(Missing key at ["filePath"])`.
 *
 * Inspect the advertised JSON schema when present; if unknown, keep both keys.
 */
export type HostFilePathKey = "filePath" | "path" | "both";
export declare function hostFilePathKey(schema: unknown): HostFilePathKey;
export declare function fileArgPhrase(schema: unknown): string;
export declare function normalizeFileToolArgs(toolName: string, parsed: unknown, schema?: unknown): unknown;
