/**
 * Synthesis of OpenCode `apply_patch` envelopes from Devin’s native write/edit tool calls.
 *
 * OpenCode 1.x `ToolRegistry.tools` may remove `edit`/`write` and advertise
 * `apply_patch` instead for a model catalog.
 *
 * This module is host-neutral: it only builds patch text. Whether to apply it
 * is decided by the caller based on the advertised catalog for the current turn.
 */
export declare const APPLY_PATCH_TOOL = "apply_patch";
export type UpdateChunk = {
    oldLines: string[];
    newLines: string[];
};
export declare function buildAddFilePatch(filePath: string, content: string): string;
export declare function buildUpdateFilePatch(filePath: string, chunks: UpdateChunk[]): string;
export type SubstringEditPlan = {
    ok: true;
    chunks: UpdateChunk[];
} | {
    ok: false;
    reason: string;
};
export declare function planSubstringEdit(source: string, oldString: string, newString: string, replaceAll?: boolean): SubstringEditPlan;
