import { APICallError } from "@ai-sdk/provider";
export class DevinProviderError extends Error {
    code;
    transient;
    replaySafe;
    retryAfterMs;
    cause;
    constructor(message, opts = {}) {
        super(message);
        this.name = "DevinProviderError";
        this.code = opts.code;
        this.transient = opts.transient;
        this.replaySafe = opts.replaySafe;
        this.retryAfterMs = opts.retryAfterMs;
        this.cause = opts.cause;
    }
}
export class DevinAuthError extends DevinProviderError {
    constructor(message, opts = {}) {
        super(message, { ...opts, transient: false });
        this.name = "DevinAuthError";
    }
}
export class DevinTransportError extends DevinProviderError {
    constructor(message, opts = {}) {
        super(message, opts);
        this.name = "DevinTransportError";
    }
}
export class DevinProtocolError extends DevinProviderError {
    constructor(message, opts = {}) {
        super(message, opts);
        this.name = "DevinProtocolError";
    }
}
export function toDevinProviderError(error, fallback = "Devin provider error") {
    if (error instanceof DevinProviderError)
        return error;
    const message = typeof fallback === "string" ? fallback : fallback.message;
    return new DevinProviderError(`${message}: ${error instanceof Error ? error.message : String(error)}`, {
        cause: error,
        replaySafe: typeof fallback === "object" ? fallback.replaySafe : undefined,
    });
}
export function isTransientGrpcStatus(code) {
    return ["unavailable", "resource_exhausted", "deadline_exceeded", "aborted"].includes(code);
}
export function devinGrpcError(prefix, code) {
    const transient = isTransientGrpcStatus(code);
    if (code === "unauthenticated" || code === "permission_denied") {
        return new DevinAuthError(`${prefix} ${code}`);
    }
    return new DevinProviderError(`${prefix} ${code}`, { code, transient, replaySafe: true });
}
export function devinHttpError(prefix, status) {
    if (status === 401 || status === 403)
        return new DevinAuthError(`${prefix} HTTP ${status}`);
    const transient = status === 429 || status >= 500;
    return new DevinProviderError(`${prefix} HTTP ${status}`, { code: String(status), transient, replaySafe: true });
}
/**
 * Non-retryable overflow. The message matches OpenCode's context-overflow
 * detector (`prompt is too long`) and the body uses `context_length_exceeded`
 * so compaction can run instead of a generic retry.
 */
export function devinContextOverflowError(detail, url) {
    const message = `prompt is too long: ${detail}`;
    return new APICallError({
        message,
        url,
        requestBodyValues: {},
        statusCode: 400,
        isRetryable: false,
        responseBody: JSON.stringify({ error: { code: "context_length_exceeded", message } }),
    });
}
export function errorCode(cause) {
    if (cause && typeof cause === "object" && "code" in cause) {
        const c = cause.code;
        if (typeof c === "string")
            return c;
    }
    return undefined;
}
