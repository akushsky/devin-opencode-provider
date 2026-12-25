import type { DevinProviderError } from "./errors.js";
export type ReplayBarrierReason = "visible-text" | "visible-reasoning" | "display-tool-lifecycle" | "non-control-exec" | "stateful-interaction" | "unknown-or-malformed-frame";
export declare class DevinAttemptReplaySafety {
    private readonly sessionId;
    private barrierReason;
    constructor(sessionId: string);
    markBarrier(reason: ReplayBarrierReason): void;
    applyTo(failure: DevinProviderError): DevinProviderError;
}
