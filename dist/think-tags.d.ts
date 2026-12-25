/**
 * Split Muse/Qwen/SWE in-band `<think>…</think>` out of visible content.
 *
 * Devin's GetChatMessage maps structured reasoning to proto #9, but several
 * models still emit the XML tags on #3 (visible text). Passing those through
 * as text-delta is what surfaces a literal `</think>` in OpenCode.
 *
 * The parser holds partial tags across chunks. For a stray `</think>` with no
 * matching open, it drops the tag and treats any prefix as reasoning until the
 * first visible text.
 */
export declare const THINK_OPEN = "<think>";
export declare const THINK_CLOSE = "</think>";
export type ThinkTagEvent = {
    kind: "text" | "reasoning";
    text: string;
};
export type ThinkTagState = {
    open: boolean;
    buf: string;
    /** True until a non-empty visible-text event is produced. */
    beforeVisibleText: boolean;
};
export declare function newThinkTagState(): ThinkTagState;
/** Longest suffix of `buf` that is a proper prefix of `tag`. */
export declare function thinkTagHoldLen(buf: string, tag: string): number;
export declare function feedThinkTags(chunk: string, state: ThinkTagState): ThinkTagEvent[];
export declare function flushThinkTags(state: ThinkTagState): ThinkTagEvent[];
/** Non-streaming split for history replay. */
export declare function splitThinkDocument(raw: string): {
    thinking: string;
    text: string;
};
