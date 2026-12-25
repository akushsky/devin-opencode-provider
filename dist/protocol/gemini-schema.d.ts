/**
 * Gemini's Cascade backend rejects JSON Schema type unions such as
 * `["number", "null"]` as an opaque `invalid_argument`. Collapse those
 * unions before tool definitions are encoded. Applies to direct Gemini
 * wire uids and to router-assigned `MODEL_GOOGLE_GEMINI_*` uids.
 */
export declare function isGeminiWireUid(uid: string | undefined): boolean;
export declare function normalizeToolSchemaForGemini(value: unknown): unknown;
