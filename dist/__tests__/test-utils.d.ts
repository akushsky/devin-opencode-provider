/**
 * Test utilities for devin-opencode-provider tests
 * Provides helper functions and mocks for testing without external dependencies
 */
export declare function createMockAuth(): {
    type: "api";
    key: string;
};
export declare function createMockOAuthAuth(): {
    type: "oauth";
    access: string;
    refresh: string;
};
export declare function createMockModelInfo(id: string, displayName?: string): {
    id: string;
    displayName: string;
    variants: never[];
    supportsThinking: boolean;
    supportsAgent: boolean;
    supportsImages: boolean;
    maxContext: number;
    maxOutput: number;
};
export declare function createMockModelInfoWithVariants(id: string, displayName: string): {
    id: string;
    displayName: string;
    variants: {
        key: string;
        parameterValues: {
            id: string;
            value: string;
        }[];
        displayName: string;
        isDefaultNonMax: boolean;
        isDefaultMax: boolean;
    }[];
    supportsThinking: boolean;
    supportsAgent: boolean;
    supportsImages: boolean;
    maxContext: number;
    maxOutput: number;
};
export declare function createMockCacheDir(): string;
export declare function delay(ms: number): Promise<void>;
export declare function createMockAbortSignal(): AbortSignal;
