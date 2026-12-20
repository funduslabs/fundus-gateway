/**
 * @file Public API of `@fundusstack/mcp-gateway-upstream`: the gateway's
 * client for upstream MCP servers. The stub MCP server
 * of the tests is part of the service's features
 * (`apps/service-mcp-gateway/test/support/stubs/servers/`).
 */
export { createUpstreamClient } from "./services/createUpstreamClient.ts";
export { decodeHeaderValue } from "./services/decodeHeaderValue.ts";
export { encodeHeaderValue } from "./services/encodeHeaderValue.ts";
export { LEGACY_PROTOCOL_VERSIONS } from "./constants/LEGACY_PROTOCOL_VERSIONS.ts";
export { PROTOCOL_VERSION } from "./constants/PROTOCOL_VERSION.ts";
export { resourceMetadataOf } from "./services/resourceMetadataOf.ts";
export { upstreamError } from "./services/upstreamError.ts";
export { UPSTREAM_ERROR_CODES } from "./constants/UPSTREAM_ERROR_CODES.ts";
export type { IClientInfo } from "./interfaces/IClientInfo.ts";
export type { IJsonRpcError } from "./interfaces/IJsonRpcError.ts";
export type { IToolCall } from "./interfaces/IToolCall.ts";
export type { IUpstreamClient } from "./interfaces/IUpstreamClient.ts";
export type { ICreateUpstreamClientArgs } from "./interfaces/ICreateUpstreamClientArgs.ts";
export type { IUpstreamError } from "./interfaces/IUpstreamError.ts";
export type { IUpstreamErrorCode } from "./interfaces/IUpstreamErrorCode.ts";
export type { IUpstreamHttpRequest } from "./interfaces/IUpstreamHttpRequest.ts";
export type { IUpstreamLimits } from "./interfaces/IUpstreamLimits.ts";
export type { IUpstreamOutcome } from "./interfaces/IUpstreamOutcome.ts";
export type { IUpstreamRequestContext } from "./interfaces/IUpstreamRequestContext.ts";
export type { IUpstreamSend } from "./interfaces/IUpstreamSend.ts";
export type { IUpstreamServer } from "./interfaces/IUpstreamServer.ts";
export type { IUpstreamTool } from "./interfaces/IUpstreamTool.ts";
