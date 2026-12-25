import { type DevinProviderError } from "./errors.js";
export type DevinContinuationOptions = {
    semanticIdleMs?: number;
    hardCapMs?: number;
    heartbeatMs?: number;
};
export type DevinContinuationPolicy = {
    semanticIdleMs: number;
    hardCapMs: number;
    heartbeatMs: number;
};
export declare const DEFAULT_DEVIN_CONTINUATION_POLICY: Readonly<DevinContinuationPolicy>;
export declare function resolveDevinContinuationPolicy(options: DevinContinuationOptions | undefined): DevinContinuationPolicy;
export type DevinPendingExecState = "pending" | "claimed" | "delivered";
export type DevinPendingExec = {
    resultField: string;
    state: DevinPendingExecState;
    registeredAt: number;
    hardDeadlineAt: number;
    toolName?: string;
    resultMetadata?: Record<string, unknown>;
    bridged?: boolean;
};
export type DevinContinuationTerminalReason = "hard-cap-expired" | "remote-clean-close" | "remote-error" | "result-write-failed" | "ambiguous-partial-write" | "heartbeat-write-failed" | "reply-write-failed" | "process-disposed" | "superseded-by-new-run" | "open-session-cap-exceeded";
export type DevinSessionCloseReason = DevinContinuationTerminalReason | "ordinary-cleanup" | "turn-ended" | "initial-write-failed";
export type DevinSession = {
    sessionId: string;
    conversationId: string;
    cacheDir?: string;
    openCodeSessionId?: string;
    pending: Map<number, DevinPendingExec>;
    displayToolCalls: Map<string, Record<string, unknown>>;
    nextBridgedExecId: number;
    blobs: Map<string, Uint8Array>;
    allowTools: boolean;
    policy: DevinContinuationPolicy;
    createdAt: number;
    lastInboundAt: number;
    lastHeartbeatWriteAt: number;
    semanticDeadlineAt: number;
    closed: boolean;
    closeError: DevinProviderError | null;
};
export declare class DevinSessionManager {
    private byExecId;
    private sessions;
    private byOpenCodeSessionId;
    private tombstones;
    private readonly now;
    private readonly tombstoneTtlMs;
    private readonly tombstoneLimit;
    private readonly maxOpenSessions;
    constructor(options?: {
        now?: () => number;
        tombstoneTtlMs?: number;
        tombstoneLimit?: number;
        maxOpenSessions?: number;
    });
    private key;
    registerSession(session: DevinSession): void;
    private enforceCap;
    close(session: DevinSession, reason?: DevinSessionCloseReason, error?: DevinProviderError): void;
    closeUnlessPending(session: DevinSession): boolean;
    private putTombstone;
}
export declare const devinSessionManager: DevinSessionManager;
