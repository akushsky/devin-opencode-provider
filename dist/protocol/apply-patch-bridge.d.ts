/**
 * Bridge Devin tool calls to OpenCode's `apply_patch` when the host swaps
 * the edit-tool family for GPT models.
 *
 * OpenCode 1.x: `ToolRegistry.tools` removes `edit`/`write` and advertises
 * `apply_patch` instead when `modelID.includes("gpt-") && !includes("oss") && !includes("gpt-4")`.
 * Devin keeps sending `edit`/`write`-style tool calls regardless, so without
 * translation every file mutation on a `gpt-5*` model is refused.
 *
 * This bridge is inert whenever `edit`/`write` are offered normally, or when
 * the host offers neither `edit`/`write` nor `apply_patch`. It is keyed purely
 * off the advertised catalog, not the model id — so it never fires on
 * OpenCode 2.0 where all three are registered.
 */
export type RemapResult = {
    type: "patched";
    patchText: string;
    originalTool: string;
    filePath: string;
} | {
    type: "refused";
    reason: string;
    originalTool: string;
} | {
    type: "passthrough";
};
/**
 * Remap a single Devin tool call to `apply_patch` when the catalog requires it.
 *
 * `toolName`/`input` are the raw Devin tool values already forwarded to OpenCode
 * (e.g. `write` with `{ path, content }` or `edit` with `{ filePath, oldText, newText }`).
 * Variations in arg key names across models are handled.
 */
export declare function remapDevinEditForApplyPatchCatalog(opts: {
    toolName: string;
    input: unknown;
    advertisedToolNames: ReadonlySet<string> | string[];
    workspaceRoot: string;
}): RemapResult;
