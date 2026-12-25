/**
 * Minimal protobuf wire helpers for Windsurf/Devin Connect-RPC.
 * Mirrors devin_mock chat_decode / proto_util and rsvedant cloud-direct wire.ts
 * but pure TS, no protobufjs dependency for MVP.
 */
export declare function encodeVarint(value: number | bigint): Uint8Array;
export declare function encodeTag(fieldNum: number, wireType: number): Uint8Array;
export declare function encodeString(fieldNum: number, value: string): Uint8Array;
export declare function encodeBytes(fieldNum: number, value: Uint8Array): Uint8Array;
export declare function encodeVarintField(fieldNum: number, value: number | bigint): Uint8Array;
export declare function encodeMessage(fieldNum: number, inner: Uint8Array): Uint8Array;
export declare function concat(...parts: Uint8Array[]): Uint8Array;
/** Connect streaming envelope: 1 byte flags + 4 byte BE length + payload */
export declare function frameEnvelope(payload: Uint8Array, flags?: number): Uint8Array;
export declare function frameEndStream(payload?: Uint8Array): Uint8Array;
/** Iter top-level fields from a raw proto bytes */
export type ProtoField = {
    num: number;
    wire: number;
    value: Uint8Array | bigint | number;
};
export declare function iterFields(buf: Uint8Array): ProtoField[];
/** Parse Connect frames from a concatenated buffer */
export declare function parseConnectFrames(buf: Uint8Array): Array<{
    flags: number;
    payload: Uint8Array;
}>;
/** Convenience: decode GetUserJwtResponse field 1 as string */
export declare function decodeUserJwtResponse(buf: Uint8Array): string | null;
