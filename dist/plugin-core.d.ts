import { createDevinLanguageModel } from "./language-model.js";
import type { CreateDevinOptions } from "./index.js";
export type DevinSdk = {
    languageModel(modelId: string): ReturnType<typeof createDevinLanguageModel>;
};
export declare function createSdk(options: CreateDevinOptions): DevinSdk;
export declare function isDevinPackage(pkg: string, providerID: string): boolean;
export declare function devinApiBaseURL(): string;
export declare function devinApiKey(): string | undefined;
