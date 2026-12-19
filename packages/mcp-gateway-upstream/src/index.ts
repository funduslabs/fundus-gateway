/**
 * @file Public API of `@fundusstack/mcp-gateway-upstream`: the gateway's
 * client for upstream MCP servers. The stub MCP server
 * of the tests is part of the service's features
 * (`apps/service-mcp-gateway/test/support/stubs/servers/`).
 */
export { createUpstreamClient } from "./services/createUpstreamClient.ts";
export { decodeHeaderValue } from "./services/decodeHeaderValue.ts";
export { encodeHeaderValue } from "./services/encodeHeaderValue.ts";
export { protocolVersion } from "./constants/protocolVersion.ts";
export { resourceMetadataOf } from "./services/resourceMetadataOf.ts";
export { upstreamError } from "./services/upstreamError.ts";
export { upstreamErrorCodes } from "./constants/upstreamErrorCodes.ts";
export type { ClientInfo } from "./interfaces/ClientInfo.ts";
export type { JsonRpcError } from "./interfaces/JsonRpcError.ts";
export type { ToolCall } from "./interfaces/ToolCall.ts";
export type { UpstreamClient } from "./interfaces/UpstreamClient.ts";
export type { UpstreamClientInput } from "./interfaces/UpstreamClientInput.ts";
export type { UpstreamError } from "./interfaces/UpstreamError.ts";
export type { UpstreamErrorCode } from "./interfaces/UpstreamErrorCode.ts";
export type { UpstreamHttpRequest } from "./interfaces/UpstreamHttpRequest.ts";
export type { UpstreamLimits } from "./interfaces/UpstreamLimits.ts";
export type { UpstreamOutcome } from "./interfaces/UpstreamOutcome.ts";
export type { UpstreamRequestOptions } from "./interfaces/UpstreamRequestOptions.ts";
export type { UpstreamSend } from "./interfaces/UpstreamSend.ts";
export type { UpstreamServer } from "./interfaces/UpstreamServer.ts";
export type { UpstreamTool } from "./interfaces/UpstreamTool.ts";
