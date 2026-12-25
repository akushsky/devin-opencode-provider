export type OpenCodeModelCost = {
    input: number;
    output: number;
    cache_read?: number;
    cache_write?: number;
    context_over_200k?: OpenCodeModelCost;
};
export type OpenCode2ModelCost = {
    tier?: {
        type: "context";
        size: number;
    };
    input: number;
    output: number;
    cache: {
        read: number;
        write: number;
    };
};
export type DevinPricingCoverage = {
    priced: string[];
    missing: string[];
};
export declare const DEVIN_UNPRICED_MODEL_IDS: readonly [];
export declare function validateOpenCodeModelCost(value: unknown, path?: string): {
    valid: boolean;
    errors: string[];
};
export declare function isOpenCodeModelCost(value: unknown): value is OpenCodeModelCost;
export declare function wireModelIdForPricing(modelId: string): {
    baseId: string;
    longContextEntry: boolean;
};
export declare function getDevinModelCost(modelId: string): OpenCodeModelCost | undefined;
export declare function applyDevinModelCost<T extends Record<string, unknown>>(modelId: string, entry: T): T & {
    cost?: OpenCodeModelCost;
};
export declare function toOpenCode2Costs(cost: OpenCodeModelCost | undefined): OpenCode2ModelCost[];
export declare function checkDevinPricingCoverage(modelIds: string[]): DevinPricingCoverage;
