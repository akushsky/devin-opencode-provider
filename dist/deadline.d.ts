export declare function withAbortDeadline<T>(timeoutMs: number, makeError: () => Error, run: (signal: AbortSignal) => Promise<T>): Promise<T>;
