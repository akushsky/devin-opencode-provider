/**
 * Metadata proto (exa.codeium_common_pb.Metadata).
 *
 * Two client identities:
 * - `cli` (default): released Devin CLI — ideName `devin-cli`, ideType `chisel`,
 *   versions `3000.6.2`. This identity is what unlocks `AssignModel` and the
 *   CLI model surface.
 * - `windsurf`: Devin Desktop / Windsurf extension capture (3.6.27 / 1.48.2).
 *   Rollback via `DEVIN_CLIENT_IDENTITY=windsurf`.
 *
 * Discovery (`GetCliModelConfigs`) uses a separate dev-channel identity:
 * ideName/extensionName `chisel`, versions `0.0.0-dev`, plus the native
 * display-slot advertisement. That identity is not the chat identity.
 *
 * `Metadata.userJwt` is field 21. `Metadata.apiKey` always carries the
 * `devin-session-token$` prefix the CLI wire requires.
 */
export declare const SESSION_TOKEN_PREFIX = "devin-session-token$";
export declare const CLI_IDE_NAME = "devin-cli";
export declare const CLI_IDE_TYPE = "chisel";
export declare const CLI_VERSION = "3000.6.2";
export declare const DISCOVERY_VERSION = "0.0.0-dev";
export declare const CLI_USER_AGENT = "devin-cli/3000.6.2";
/** Display slots the native CLI advertises on discovery Metadata field 30. */
export declare const DISCOVERY_DISPLAY_SLOTS: readonly [3, 4, 6, 7, 8];
/** Requested, then hidden from the OpenCode picker (quick-review, internal-default). */
export declare const INTERNAL_DISPLAY_SLOTS: Set<number>;
export declare const DISPLAY_MODEL_ROUTER = 3;
export type ClientIdentity = "cli" | "windsurf";
export type MetadataOpts = {
    apiKey: string;
    userJwt?: string;
    sessionId?: string;
    requestId?: bigint;
    triggerId?: string;
    extensionVersion?: string;
    ideVersion?: string;
    /** Defaults to `DEVIN_CLIENT_IDENTITY`, which defaults to `cli`. */
    identity?: ClientIdentity;
};
/** `Metadata.os` vocabulary. `process.platform` is fixed for the process lifetime. */
export declare function cascadeOs(): "darwin" | "windows" | "linux";
export declare function resolveClientIdentity(raw?: string | undefined): ClientIdentity;
/** Session token as the CLI wire carries it: the scheme prefix is required. */
export declare function normalizeSessionToken(apiKey: string | undefined): string;
/** Released Devin CLI Metadata (`GetUserJwt`, `AssignModel`, `GetChatMessage`, `GetUserStatus`). */
export declare function buildCliMetadata(opts: MetadataOpts): Uint8Array;
/**
 * Dev-channel Metadata for `GetCliModelConfigs`.
 * ideName and extensionName are `chisel`; versions are `0.0.0-dev`.
 */
export declare function buildDiscoveryMetadata(opts: MetadataOpts & {
    displaySlots?: readonly number[];
}): Uint8Array;
/** Devin Desktop / Windsurf Metadata. Kept for `DEVIN_CLIENT_IDENTITY=windsurf`. */
export declare function buildWindsurfMetadata(opts: MetadataOpts): Uint8Array;
export declare function buildMetadata(opts: MetadataOpts): Uint8Array;
/** Unary stays `application/proto`. Streams stay Connect-framed gzip. */
export declare function cascadeConnectHeaders(mode: "unary" | "stream"): Record<string, string>;
