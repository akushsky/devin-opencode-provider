/**
 * Map Devin-emitted tool names/args onto the advertised OpenCode catalog.
 *
 * OpenCode 1.x uses `bash` + `filePath` + `task`.
 * OpenCode 2.0 uses `shell` + `path` + `subagent`.
 * File-path keys live in `file-tool-args.ts`; this module covers shell and
 * task/subagent identity (and the task argument shape).
 */
export type HostShellTool = "bash" | "shell";
export type HostTaskTool = "task" | "subagent";
export declare function advertisedToolNames(tools: readonly {
    name?: string;
}[]): Set<string>;
/** Host shell tool id. Prefer `shell` only when `bash` is absent. */
export declare function hostShellTool(names: Iterable<string>): HostShellTool;
/** Host task executor. Prefer `task` when both are advertised (OpenCode 1.x). */
export declare function hostTaskTool(names: Iterable<string>): HostTaskTool | undefined;
export declare function remapHostToolName(name: string, advertised: Set<string>): string;
/** Remap a Devin-emitted tool name/args onto the advertised host catalog. */
export declare function remapEmittedToolCall(toolName: string, parsed: unknown, advertised: Set<string>): {
    toolName: string;
    args: unknown;
};
/**
 * Rewrite native `task` / `subagent` argument maps onto the advertised host
 * executor. OpenCode 2 `subagent` uses `agent` / `sessionID`; 1.x `task` uses
 * `subagent_type` / `task_id`.
 */
export declare function remapTaskToolCall(toolName: string, parsed: unknown, advertised: Set<string>): {
    toolName: string;
    args: unknown;
};
