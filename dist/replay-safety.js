import { trace } from "./debug.js";
export class DevinAttemptReplaySafety {
    sessionId;
    barrierReason;
    constructor(sessionId) {
        this.sessionId = sessionId;
    }
    markBarrier(reason) {
        if (this.barrierReason)
            return;
        this.barrierReason = reason;
        trace(`devin replay barrier: reason=${reason} sessionId=${this.sessionId}`);
    }
    applyTo(failure) {
        failure.replaySafe = this.barrierReason === undefined && failure.replaySafe;
        if (this.barrierReason)
            trace(`devin replay suppressed: reason=${this.barrierReason} sessionId=${this.sessionId}`);
        return failure;
    }
}
