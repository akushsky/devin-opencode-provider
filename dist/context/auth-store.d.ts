export type StoredAuth = {
    type: "oauth";
    access: string;
    refresh: string;
    expires: number;
    accountId?: string;
    enterpriseUrl?: string;
} | {
    type: "api";
    key: string;
    metadata?: Record<string, string>;
};
export declare function readStoredAuth(providerId: string): Promise<StoredAuth | undefined>;
export declare function asStoredAuth(value: unknown): StoredAuth | undefined;
