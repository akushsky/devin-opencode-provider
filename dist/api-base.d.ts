/** Public Cascade host. Enterprise tenants replace this via JWT `customApiServerUrl`. */
export declare const PUBLIC_CASCADE_ORIGIN = "https://server.codeium.com";
/**
 * Host precedence for chat, discovery, and `AssignModel`:
 * 1. `DEVIN_API_BASE_URL`
 * 2. `WINDSURF_API_BASE_URL` (legacy alias)
 * 3. A configured base that is not the public Cascade origin
 * 4. `GetUserJwt` field 2 `customApiServerUrl`
 * 5. Public Cascade origin
 *
 * `GetUserJwt` itself is always minted against (1), else (2), else the
 * configured base, else the public origin — never against the custom URL
 * the response has not returned yet.
 */
export declare function normalizeApiBase(raw: string | undefined): string | undefined;
export declare function explicitCascadeBaseOverride(): string | undefined;
export declare function cascadeMintHost(configured?: string): string;
export declare function resolveCascadeApiBase(input?: {
    configured?: string;
    customApiServerUrl?: string;
}): string;
