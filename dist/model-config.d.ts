import { type ModelInfo } from "./models.js";
export declare function thinkingSuffixBaseNames(models: ModelInfo[]): Set<string>;
export declare function modelInfoToConfig(mi: ModelInfo, options?: {
    thinkingSuffix?: boolean;
}): Record<string, any>;
export declare function modelsToConfig(models: ModelInfo[]): Record<string, any>;
export declare function modelInfoToConfigForTest(mi: ModelInfo): unknown;
