export type DevinModelContext = {
    maxContext?: number;
    maxContextForMaxMode?: number;
};
export type DevinModelCapabilities = {
    supportsImages: boolean;
    supportsVideo?: boolean;
    supportsDocuments?: boolean;
};
export declare function getDocumentedDevinModelContext(modelId: string): DevinModelContext | undefined;
export declare function getDocumentedDevinModelCapabilities(modelId: string): DevinModelCapabilities | undefined;
export declare function resolveDevinModelSupportsImages(modelId: string, availableModelsValue?: boolean): boolean;
export declare function resolveDevinModelSupportsVideo(modelId: string, availableModelsValue?: boolean): boolean;
export declare function resolveDevinModelSupportsDocuments(modelId: string, availableModelsValue?: boolean): boolean;
