/**
 * Synthesis of OpenCode `apply_patch` envelopes from Devin’s native write/edit tool calls.
 *
 * OpenCode 1.x `ToolRegistry.tools` may remove `edit`/`write` and advertise
 * `apply_patch` instead for a model catalog.
 *
 * This module is host-neutral: it only builds patch text. Whether to apply it
 * is decided by the caller based on the advertised catalog for the current turn.
 */
export const APPLY_PATCH_TOOL = "apply_patch";
const BEGIN = "*** Begin Patch";
const END = "*** End Patch";
export function buildAddFilePatch(filePath, content) {
    const lines = splitLines(content);
    return [BEGIN, `*** Add File: ${filePath}`, ...lines.map((line) => `+${line}`), END].join("\n");
}
export function buildUpdateFilePatch(filePath, chunks) {
    const body = [];
    for (const chunk of chunks) {
        body.push("@@");
        for (const line of chunk.oldLines)
            body.push(`-${line}`);
        for (const line of chunk.newLines)
            body.push(`+${line}`);
    }
    return [BEGIN, `*** Update File: ${filePath}`, ...body, END].join("\n");
}
export function planSubstringEdit(source, oldString, newString, replaceAll = false) {
    if (oldString === "")
        return { ok: false, reason: "the text to replace is empty" };
    const offsets = [];
    for (let at = source.indexOf(oldString); at !== -1; at = source.indexOf(oldString, at + oldString.length)) {
        offsets.push(at);
    }
    if (offsets.length === 0)
        return { ok: false, reason: "the text to replace was not found in the file" };
    if (offsets.length > 1 && !replaceAll) {
        return { ok: false, reason: `the text to replace appears ${offsets.length} times; it must be unique` };
    }
    const targets = replaceAll ? offsets : offsets.slice(0, 1);
    const chunks = [];
    let previousEnd = -1;
    for (const offset of targets) {
        const start = lineStart(source, offset);
        const end = lineEnd(source, offset + oldString.length);
        if (start < previousEnd) {
            return { ok: false, reason: "overlapping replacements cannot be expressed as a patch" };
        }
        previousEnd = end;
        const before = source.slice(start, offset);
        const after = source.slice(offset + oldString.length, end);
        chunks.push({
            oldLines: splitLines(source.slice(start, end)),
            newLines: splitLines(before + newString + after),
        });
    }
    return { ok: true, chunks };
}
function splitLines(text) {
    const normalized = text.endsWith("\n") ? text.slice(0, -1) : text;
    return normalized.split("\n");
}
function lineStart(source, offset) {
    const at = source.lastIndexOf("\n", offset - 1);
    return at === -1 ? 0 : at + 1;
}
function lineEnd(source, offset) {
    const at = source.indexOf("\n", offset);
    return at === -1 ? source.length : at;
}
