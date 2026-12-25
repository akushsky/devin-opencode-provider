/**
 * Convert OpenCode 1.x/2.0 file-read renderings into raw file text. Truncation
 * signals are replaced with a provider marker that cannot be mistaken for file
 * content and can be rejected if a model echoes it into a whole-file write.
 */
export declare function normalizeOpenCodeReadOutput(output: string, toolInput?: unknown): string;
