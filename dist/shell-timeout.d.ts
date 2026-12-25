/** Devin agent.v1 TimeoutBehavior enum values. */
export declare const DEVIN_TIMEOUT_CANCEL = 1;
export declare const DEVIN_TIMEOUT_BACKGROUND = 2;
/** Private marker for Devin `background_shell_spawn_args` detach wrappers. */
export declare const BACKGROUND_SHELL_MARKER = "__DEVIN_BACKGROUND_SHELL__";
export type DevinShellPolicy = {
    command: string;
    workingDirectory: string;
    timeoutMs: number;
    timeoutBehavior: number;
    hardTimeoutMs?: number;
    /** Immediate nohup detach for Devin `background_shell_spawn_args`. */
    backgroundSpawn?: boolean;
};
export type DevinShellOutcome = {
    kind: "exit";
    code: number;
} | {
    kind: "timeout";
    timeoutMs: number;
} | {
    kind: "backgrounded";
    shellId: number;
    pid: number;
    command: string;
    workingDirectory: string;
    msToWait: number;
    reason: 1;
};
/** Track OpenCode's configured shell from the classic config hook. */
export declare function setDevinShellPath(shell: string | undefined): void;
/**
 * Mirror the relevant part of OpenCode Shell.acceptable(): fish/nu are denied,
 * then POSIX falls back to bash when installed and `/bin/sh` otherwise.
 */
export declare function resolveDevinShellKind(shell?: string | undefined): "bash" | "zsh" | "sh" | "dash" | "other";
export declare function shellPolicyFromMetadata(metadata: Record<string, unknown> | undefined): DevinShellPolicy | undefined;
/** Register a Devin shell request before OpenCode executes its emitted tool call. */
export declare function registerDevinShellCall(toolCallId: string, metadata: Record<string, unknown> | undefined): void;
/**
 * F11 / soft-background helper.
 *
 * Run a Devin soft-background command for its foreground window, then leave
 * it detached (`nohup`) if still alive. The sentinel is removed by the after
 * hook before OpenCode stores/renders the result.
 *
 * This approximates Devin's TIMEOUT_BACKGROUND semantics through OpenCode's
 * foreground-only bash tool. Residual: after OpenCode returns, the child (and
 * optional hard-timeout watchdog) may still be running; this provider does not
 * reap leftover processes — cleanup is left to the user / OS.
 */
export declare function buildSoftBackgroundCommand(policy: DevinShellPolicy): string;
/**
 * F11 / background_shell_spawn_args helper.
 *
 * OpenCode's bash tool is foreground-only. Detach the requested command inside
 * that one foreground call (`nohup … &`) and print a private marker containing
 * the spawned PID and log path. With stdin and all output redirected, the host
 * shell can return immediately instead of retaining OpenCode's tool pipe.
 *
 * Residual: the detached child is not reaped by this provider after OpenCode
 * completes the tool call; cleanup is left to the user / OS.
 */
export declare function buildBackgroundShellCommand(command: string): string;
/**
 * Prepare OpenCode Bash args before execution when Devin requested wrapping.
 *
 * bash/zsh source the shell.env injector, so the original command remains in
 * OpenCode's permission/UI state. sh/dash ignore those startup variables; for
 * them, use a short `exec wrapper.sh` command that contains no user payload.
 *
 * background_shell_spawn may already contain the inline non-plugin fallback.
 * The classic hook replaces it with the original command (bash/zsh) or the
 * shorter wrapper-file command (sh/dash), avoiding duplicate execution.
 */
export declare function prepareDevinShellArgs(toolCallId: string, args: Record<string, unknown>, options?: {
    preferWrapperCommand?: boolean;
}): void;
/** Restore the model-facing command in OpenCode's completed tool title. */
export declare function devinShellOriginalCommand(toolCallId: string): string | undefined;
/** Drop injector temp files for a finished/abandoned Devin shell call. */
export declare function releaseDevinShellEnv(toolCallId: string): void;
/**
 * Env vars for OpenCode's shell.env hook. bash/zsh execute the injector; the
 * same materialized wrapper backs the direct-command sh/dash fallback.
 */
export declare function devinShellEnvForCall(toolCallId: string | undefined): Record<string, string> | undefined;
/**
 * OpenCode 2.0 `shell.create.before` has no tool-call id.
 *
 * Match a unique visible command first (collision suffixes), then a timeout
 * the before-hook stamped, then command + working directory. If more than
 * one pending wrap still matches, return nothing — assigning the wrong
 * injector is worse than leaving the command unwrapped.
 */
export type DevinShellEnvHint = {
    timeout?: number;
};
export declare function devinShellEnvForCommand(command: string | undefined, workingDirectory?: string, hint?: DevinShellEnvHint): Record<string, string> | undefined;
/**
 * Strip private wrapper sentinels / OpenCode timeout envelopes for display.
 * Does not record outcomes — use {@link captureDevinShellResult} for that.
 */
export declare function sanitizeDevinShellDisplayOutput(output: string, policy?: DevinShellPolicy): string;
/** Sanitize a secondary display string (e.g. Bash `metadata.output`) for a registered call. */
export declare function sanitizeRegisteredDevinShellOutput(toolCallId: string, output: string): string;
/**
 * Capture Bash completion in the classic plugin's after hook. Returns the
 * sanitized output that OpenCode should store and render.
 */
export declare function captureDevinShellResult(toolCallId: string, output: string, metadata?: Record<string, unknown>): string;
/** Consume the structured result, with an inline fallback when no plugin hook ran. */
export declare function consumeDevinShellResult(toolCallId: string, output: string): {
    output: string;
    outcome?: DevinShellOutcome;
};
/** Drop in-flight shell tracking without forgetting the configured shell path. */
export declare function clearDevinShellTracking(): void;
/** Test/process cleanup. */
export declare function resetDevinShellCalls(): void;
