export declare const MAX_DEVIN_IMAGE_INPUT_BYTES: number;
export declare const MAX_DEVIN_ATTACHMENT_BYTES: number;
export type DevinImageInput = {
    data: Uint8Array;
    filename: string;
    mimeType: string;
};
export type DevinFileAttachment = {
    kind: "image" | "video" | "document";
    data?: Uint8Array;
    url?: string;
    filename: string;
    mimeType: string;
};
export type DevinHistoryImageExtraction = {
    images: DevinImageInput[];
    hashes: string[];
    candidateCount: number;
    duplicateCount: number;
};
export type DevinPromptImageExtraction = DevinHistoryImageExtraction & {
    userImageCount: number;
};
export type DevinPromptAttachmentExtraction = {
    attachments: DevinFileAttachment[];
    hashes: string[];
    candidateCount: number;
    duplicateCount: number;
    userAttachmentCount: number;
};
export declare function hasDevinUserImages(lastUser: Record<string, unknown> | undefined): boolean;
export declare function hasDevinUserFileAttachments(lastUser: Record<string, unknown> | undefined): boolean;
export declare function assertDevinUserImageSupport(lastUser: Record<string, unknown> | undefined, supportsImages: boolean, modelId: string): void;
export declare function assertDevinUserAttachmentSupport(lastUser: Record<string, unknown> | undefined, caps: {
    supportsImages: boolean;
    supportsVideo: boolean;
    supportsDocuments: boolean;
}, modelId: string): void;
export declare function extractDevinUserImages(lastUser: Record<string, unknown> | undefined, signal?: AbortSignal, maxBytes?: number): Promise<DevinImageInput[]>;
export declare function extractDevinUserAttachments(lastUser: Record<string, unknown> | undefined, options: {
    signal?: AbortSignal;
    maxBytes?: number;
    supportsImages: boolean;
    supportsVideo: boolean;
    supportsDocuments: boolean;
}): Promise<DevinFileAttachment[]>;
export declare function extractDevinHistoryImages(prompt: readonly unknown[], options: {
    supportsImages: boolean;
    seenHashes?: ReadonlySet<string>;
    signal?: AbortSignal;
    maxBytes?: number;
    filenameOffset?: number;
}): Promise<DevinHistoryImageExtraction>;
export declare function extractDevinPromptImages(prompt: readonly unknown[], lastUser: Record<string, unknown> | undefined, options: {
    supportsImages: boolean;
    seenHistoryHashes?: ReadonlySet<string>;
    signal?: AbortSignal;
    maxBytes?: number;
}): Promise<DevinPromptImageExtraction>;
export declare function extractDevinPromptAttachments(prompt: readonly unknown[], lastUser: Record<string, unknown> | undefined, options: {
    supportsImages: boolean;
    supportsVideo: boolean;
    supportsDocuments: boolean;
    seenHistoryHashes?: ReadonlySet<string>;
    signal?: AbortSignal;
    maxBytes?: number;
}): Promise<DevinPromptAttachmentExtraction>;
export declare function attachmentToContentPart(att: DevinFileAttachment): {
    type: "image" | "video" | "document";
    mimeType: string;
    base64Data?: string;
    url?: string;
    filename?: string;
    caption?: string;
};
