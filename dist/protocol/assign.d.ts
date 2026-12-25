export declare const ASSIGN_MODEL_PATH = "/exa.api_server_pb.ApiServerService/AssignModel";
export type ModelAssignment = {
    modelUid: string;
    assignmentJwt: string;
};
/**
 * `AssignModelRequest`:
 * 1 Metadata (CLI identity, no user JWT — the session token alone),
 * 2 model_router_uid,
 * 3 cascade_id (must match the following GetChatMessage),
 * 5 ChatMessagePrompt for the current user turn only (empty message id).
 *
 * `AssignModelResponse.assignment` is field 1:
 * 1 assignment_jwt, 2 model_uid.
 */
export declare function encodeRouterPrompt(text: string): Uint8Array;
export declare function encodeAssignModelRequest(args: {
    apiKey: string;
    modelRouterUid: string;
    cascadeId: string;
    userText?: string;
    sessionId?: string;
    requestId?: bigint;
    triggerId?: string;
}): Uint8Array;
export declare function parseAssignModelResponse(buf: Uint8Array): ModelAssignment | null;
export declare function assignCascadeModel(args: {
    apiKey: string;
    host: string;
    modelRouterUid: string;
    cascadeId: string;
    userText?: string;
    signal?: AbortSignal;
}): Promise<ModelAssignment>;
