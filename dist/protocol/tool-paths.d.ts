/**
 * Host tool names are matched exactly. MCP tools such as `github_read_file`
 * or `db_execute`, and OpenCode 2 Code Mode `execute` (JavaScript whose
 * result is a returned string or JSON), carry arbitrary data: repo slugs,
 * branch names, and MIME types would otherwise be rewritten into invented
 * workspace paths.
 */
export declare function isReadToolName(name: string): boolean;
/**
 * Ground relative paths in tool text the model will see again next turn.
 * Grep and glob keep every match preview; only path headers and path-list
 * rows are rewritten. Only the canonical `read`, `grep`, `glob`, `bash`, and
 * `shell` host tools are touched; every other tool is left byte-for-byte.
 */
export declare function groundToolResultText(toolName: string, output: string, workspaceRoot: string | undefined, toolInput?: unknown): string;
