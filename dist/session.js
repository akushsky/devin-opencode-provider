import { trace } from "./debug.js";
import { DevinProtocolError } from "./errors.js";
export const DEFAULT_DEVIN_CONTINUATION_POLICY = {
    semanticIdleMs: 120_000,
    hardCapMs: 600_000,
    heartbeatMs: 5_000,
};
const MAX_TIMER_MS = 2_147_483_647;
const DEFAULT_TOMBSTONE_TTL_MS = 15 * 60_000;
const DEFAULT_TOMBSTONE_LIMIT = 1_024;
const DEFAULT_MAX_OPEN_SESSIONS = 24;
function positiveInteger(name, value, fallback) {
    const resolved = value === undefined ? fallback : value;
    if (typeof resolved !== "number" || !Number.isSafeInteger(resolved) || resolved <= 0 || resolved > MAX_TIMER_MS) {
        throw new DevinProtocolError(`Devin continuation ${name} must be a positive integer no greater than ${MAX_TIMER_MS}`);
    }
    return resolved;
}
export function resolveDevinContinuationPolicy(options) {
    if (options !== undefined && (options === null || typeof options !== "object" || Array.isArray(options)))
        throw new DevinProtocolError("Devin continuation options must be an object");
    for (const key of Object.keys(options ?? {}))
        if (!["heartbeatMs", "semanticIdleMs", "hardCapMs"].includes(key))
            throw new DevinProtocolError(`Unknown Devin continuation option: ${key}`);
    const heartbeatMs = positiveInteger("heartbeatMs", options?.heartbeatMs, DEFAULT_DEVIN_CONTINUATION_POLICY.heartbeatMs);
    const semanticIdleMs = positiveInteger("semanticIdleMs", options?.semanticIdleMs, DEFAULT_DEVIN_CONTINUATION_POLICY.semanticIdleMs);
    const hardCapMs = positiveInteger("hardCapMs", options?.hardCapMs, DEFAULT_DEVIN_CONTINUATION_POLICY.hardCapMs);
    if (heartbeatMs >= semanticIdleMs)
        throw new DevinProtocolError("Devin continuation heartbeatMs must be less than semanticIdleMs");
    if (semanticIdleMs > hardCapMs)
        throw new DevinProtocolError("Devin continuation semanticIdleMs must be no greater than hardCapMs");
    return { heartbeatMs, semanticIdleMs, hardCapMs };
}
export class DevinSessionManager {
    byExecId = new Map();
    sessions = new Set();
    byOpenCodeSessionId = new Map();
    tombstones = new Map();
    now;
    tombstoneTtlMs;
    tombstoneLimit;
    maxOpenSessions;
    constructor(options = {}) {
        this.now = options.now ?? Date.now;
        this.tombstoneTtlMs = positiveInteger("tombstoneTtlMs", options.tombstoneTtlMs, DEFAULT_TOMBSTONE_TTL_MS);
        this.tombstoneLimit = positiveInteger("tombstoneLimit", options.tombstoneLimit, DEFAULT_TOMBSTONE_LIMIT);
        this.maxOpenSessions = positiveInteger("maxOpenSessions", options.maxOpenSessions, DEFAULT_MAX_OPEN_SESSIONS);
    }
    key(sessionId, execId) { return `${sessionId}:${execId}`; }
    registerSession(session) {
        if (session.closed)
            throw new DevinProtocolError("Cannot register a closed Devin session");
        if (this.sessions.has(session))
            return;
        this.sessions.add(session);
        if (session.openCodeSessionId) {
            const prior = this.byOpenCodeSessionId.get(session.openCodeSessionId);
            if (prior && prior !== session && !prior.closed) {
                trace(`devin sessionManager: superseding stale ${prior.sessionId} with ${session.sessionId}`);
                this.close(prior, "superseded-by-new-run");
            }
            this.byOpenCodeSessionId.set(session.openCodeSessionId, session);
        }
        this.enforceCap(session);
    }
    enforceCap(justRegistered) {
        while (this.sessions.size > this.maxOpenSessions) {
            let oldest;
            for (const c of this.sessions) {
                if (c !== justRegistered && (!oldest || c.createdAt < oldest.createdAt))
                    oldest = c;
            }
            if (!oldest)
                return;
            trace(`devin sessionManager: cap exceeded (${this.sessions.size} > ${this.maxOpenSessions}), closing ${oldest.sessionId}`);
            this.close(oldest, "open-session-cap-exceeded");
        }
    }
    close(session, reason = "ordinary-cleanup", error) {
        if (session.closed)
            return;
        session.closed = true;
        session.closeError = error ?? session.closeError ?? null;
        trace(`devin sessionManager.close: reason=${reason} pending=${session.pending.size}`);
        for (const id of session.pending.keys()) {
            const key = this.key(session.sessionId, id);
            this.byExecId.delete(key);
            if (!["ordinary-cleanup", "turn-ended", "initial-write-failed"].includes(reason))
                this.putTombstone(key, reason);
        }
        session.pending.clear();
        session.displayToolCalls?.clear();
        session.blobs?.clear();
        this.sessions.delete(session);
        if (session.openCodeSessionId && this.byOpenCodeSessionId.get(session.openCodeSessionId) === session)
            this.byOpenCodeSessionId.delete(session.openCodeSessionId);
    }
    closeUnlessPending(session) {
        if (session.closed)
            return true;
        if (session.pending.size > 0) {
            trace(`devin sessionManager.closeUnlessPending: KEEP pending=${session.pending.size}`);
            return false;
        }
        this.close(session, "ordinary-cleanup");
        return true;
    }
    putTombstone(key, reason) {
        this.tombstones.set(key, { reason, expiresAt: this.now() + this.tombstoneTtlMs });
        while (this.tombstones.size > this.tombstoneLimit) {
            const oldest = this.tombstones.keys().next().value;
            if (!oldest)
                break;
            this.tombstones.delete(oldest);
        }
    }
}
export const devinSessionManager = new DevinSessionManager();
