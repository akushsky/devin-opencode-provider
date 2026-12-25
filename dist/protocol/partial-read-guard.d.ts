export type PartialReadMutationRefusal = {
    reason: string;
    filePath?: string;
};
/** Refuse only whole-file mutations that echo this provider's partial-read marker. */
export declare function partialReadMutationRefusal(toolName: string, input: unknown): PartialReadMutationRefusal | undefined;
/** Remove mutation content while retaining metadata, forcing host validation to fail without changing a file. */
export declare function mutationArgsWithoutContent(input: unknown): Record<string, unknown>;
