export declare class AuthExchangeError extends Error {
    cause?: unknown | undefined;
    constructor(message: string, cause?: unknown | undefined);
}
export declare class AuthRefreshError extends Error {
    cause?: unknown | undefined;
    constructor(message: string, cause?: unknown | undefined);
}
export declare function isExpiringSoon(jwt: string, thresholdS?: number): boolean;
export declare function decodeJwtPayload(jwt: string): Record<string, unknown> | null;
export declare function decodeJwtExpiryMs(jwt: string): number | null;
export type TokenPair = {
    accessToken: string;
    refreshToken?: string;
};
export type UserJwtMint = {
    jwt: string;
    expiresAt: number;
    customApiServerUrl?: string;
};
/** `GetUserJwtResponse`: field 1 user JWT, field 2 enterprise Cascade base. */
export declare function parseGetUserJwtBody(buf: Uint8Array): {
    jwt: string | null;
    customApiServerUrl?: string;
};
export declare function mintUserJwt(apiKey: string, host?: string, signal?: AbortSignal): Promise<UserJwtMint>;
export declare function getCachedUserAuth(apiKey: string, host?: string, signal?: AbortSignal): Promise<UserJwtMint>;
export declare function getCachedUserJwt(apiKey: string, host?: string, signal?: AbortSignal): Promise<string>;
export declare function clearCachedUserJwt(): void;
export declare function resolveBearerToken(input: {
    accessToken?: string;
    apiKey?: string;
    baseUrl?: string;
}): Promise<string>;
export type PkceParams = {
    verifier: string;
    challenge: string;
    uuid: string;
};
export declare function generatePkceParams(): PkceParams;
export declare function generatePkceChallenge(verifier: string): Promise<string>;
export declare function buildLoginUrl(challenge: string, uuid: string, websiteUrl?: string): string;
export declare class AuthPollError extends Error {
    cause?: unknown | undefined;
    constructor(message: string, cause?: unknown | undefined);
}
export declare class AuthTimeoutError extends Error {
    constructor(message: string);
}
export declare function buildWindsurfLoginUrl(state: string, port: number, websiteUrl?: string): string;
export declare function buildDevinLoginUrl(opts: {
    state: string;
    codeChallenge: string;
    redirectUri: string;
    websiteUrl?: string;
}): string;
export declare function exchangeDevinCode(opts: {
    code: string;
    codeVerifier: string;
    apiBaseUrl?: string;
    signal?: AbortSignal;
}): Promise<{
    token: string;
}>;
type LoopbackServer = {
    port: number;
    close: () => void;
    waitForToken: (expectedState: string, signal?: AbortSignal) => Promise<string>;
    waitForCode: (expectedState: string, signal?: AbortSignal) => Promise<string>;
};
export declare function createLoopbackServer(preferredPort?: number): Promise<LoopbackServer>;
export type WindsurfRegistrationResult = {
    apiKey: string;
    name: string;
    apiServerUrl: string;
};
export declare function registerWindsurfUser(firebaseToken: string, signal?: AbortSignal): Promise<WindsurfRegistrationResult>;
export declare function pollForWindsurfTokens(state: string, server: LoopbackServer, signal?: AbortSignal): Promise<WindsurfRegistrationResult>;
export declare function pollForDevinTokens(opts: {
    state: string;
    server: LoopbackServer;
    codeVerifier: string;
    apiBaseUrl?: string;
    signal?: AbortSignal;
}): Promise<{
    token: string;
}>;
export {};
