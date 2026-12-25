import { APICallError } from "@ai-sdk/provider";
export declare class DevinProviderError extends Error {
    code?: string;
    transient?: boolean;
    replaySafe?: boolean;
    retryAfterMs?: number;
    cause?: unknown;
    constructor(message: string, opts?: {
        code?: string;
        transient?: boolean;
        replaySafe?: boolean;
        retryAfterMs?: number;
        cause?: unknown;
    });
}
export declare class DevinAuthError extends DevinProviderError {
    constructor(message: string, opts?: {
        code?: string;
        cause?: unknown;
    });
}
export declare class DevinTransportError extends DevinProviderError {
    constructor(message: string, opts?: {
        transient?: boolean;
        replaySafe?: boolean;
        code?: string;
        cause?: unknown;
    });
}
export declare class DevinProtocolError extends DevinProviderError {
    constructor(message: string, opts?: {
        code?: string;
        cause?: unknown;
    });
}
export declare function toDevinProviderError(error: unknown, fallback?: string | {
    message: string;
    replaySafe?: boolean;
}): DevinProviderError;
export declare function isTransientGrpcStatus(code: string): boolean;
export declare function devinGrpcError(prefix: string, code: string): DevinProviderError;
export declare function devinHttpError(prefix: string, status: number): DevinProviderError;
/**
 * Non-retryable overflow. The message matches OpenCode's context-overflow
 * detector (`prompt is too long`) and the body uses `context_length_exceeded`
 * so compaction can run instead of a generic retry.
 */
export declare function devinContextOverflowError(detail: string, url: string): APICallError;
export declare function errorCode(cause: unknown): string | undefined;
