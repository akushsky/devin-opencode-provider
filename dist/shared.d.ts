export declare const WINDSURF_API_HOST = "server.codeium.com";
export declare const WINDSURF_WEBSITE_HOST = "windsurf.com";
export declare const DEVIN_WEBSITE_HOST = "app.devin.ai";
export declare const DEVIN_API_HOST = "api.devin.ai";
export declare const DEVIN_AUTH_HOST = "api.devin.ai";
export declare const WINDSURF_REGISTER_HOST = "register.windsurf.com";
export declare const WINDSURF_OAUTH_CLIENT_ID = "3GUryQ7ldAeKEuD2obYnppsnmj58eP5u";
export declare const FALLBACK_CLIENT_VERSION = "windsurf-1.0.0";
export declare const DEVIN_PROVIDER_ID = "devin";
export declare const WINDSURF_PROVIDER_ID = "windsurf";
export declare const PRIMARY_PROVIDER_ID = "devin";
/** Private provider option injected by the OpenCode plugin for summary turns. */
export declare const DEVIN_COMPACTION_OPTION = "opencodeCompaction";
/** Current OpenCode primary agent; used to tag request-local generation options. */
export declare const DEVIN_HOST_AGENT_OPTION = "opencodeHostAgent";
/** Keep alias for backwards compat — Windsurf rebranded to Devin Desktop */
export declare const COMPATIBLE_PROVIDER_IDS: string[];
export declare const CHAT_PATH = "/exa.api_server_pb.ApiServerService/GetChatMessage";
export declare const USER_STATUS_PATH = "/exa.seat_management_pb.SeatManagementService/GetUserStatus";
export declare const USER_JWT_PATH = "/exa.auth_pb.AuthService/GetUserJwt";
export declare const MODEL_CACHE_FILE = "devin-models.json";
export declare const MODEL_CACHE_SCHEMA_VERSION = 5;
export declare const MODEL_CACHE_TTL_MS = 86400000;
export declare const VERSION_CACHE_FILE = "devin-client-version.json";
export declare const CONTENT_TYPE_CONNECT_PROTO = "application/connect+proto";
export declare const CONNECT_PROTOCOL_VERSION = "1";
export type ReasoningEffort = "low" | "medium" | "high" | "xhigh" | "max";
