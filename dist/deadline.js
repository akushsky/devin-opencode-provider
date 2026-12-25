export async function withAbortDeadline(timeoutMs, makeError, run) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(makeError()), timeoutMs);
    // @ts-ignore unref
    timer.unref?.();
    try {
        return await run(controller.signal);
    }
    finally {
        clearTimeout(timer);
    }
}
