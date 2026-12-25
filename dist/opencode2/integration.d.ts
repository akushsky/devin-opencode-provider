import type { CredentialValue, IntegrationDomain, IntegrationDraft } from "./types.js";
/**
 * Integration registration for the OpenCode 2.0 plugin — the replacement for the
 * classic plugin's `auth` hook (`methods` + `loader`).
 *
 * Devin uses its PKCE loopback (`app.devin.ai` + `api.devin.ai`). Devin API
 * keys are passed through to `GetUserJwt` without an intermediate exchange.
 */
export declare const DEVIN_OAUTH_METHOD_ID = "oauth";
/** Env vars that can supply a Devin API key without running /connect. */
export declare const DEVIN_ENV_NAMES: string[];
/** Register the Devin integration and its three connection methods. */
export declare function applyDevinIntegration(draft: IntegrationDraft): void;
/**
 * Turn a stored credential into a Devin access token.
 *
 * OAuth credentials already hold a session token (or JWT). A `key` credential
 * is the raw API key (`sk-ws-01-...`, `cog_...`, `devin-session-token$...`)
 * which is used as-is — the chat layer mints `GetUserJwt` per-request via
 * `getCachedUserJwt`, mirroring the classic plugin's behavior.
 */
export declare function accessTokenFromCredential(credential: CredentialValue | undefined): Promise<string | undefined>;
/** Resolve the active Devin connection into an access token, if any. */
export declare function resolveDevinAccessToken(integration: IntegrationDomain): Promise<string | undefined>;
