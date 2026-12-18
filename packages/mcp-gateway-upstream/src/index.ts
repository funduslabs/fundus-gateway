/**
 * @file Public API of `@fundusstack/mcp-gateway-upstream`: the gateway's
 * client for upstream MCP servers. The stub MCP server
 * for tests is `@fundusstack/mcp-gateway-upstream/testing`.
 */
export { createUpstreamClient } from "./createUpstreamClient.ts";
export { decodeHeaderValue } from "./decodeHeaderValue.ts";
export { encodeHeaderValue } from "./encodeHeaderValue.ts";
export { protocolVersion } from "./protocolVersion.ts";
export { resourceMetadataOf } from "./resourceMetadataOf.ts";
export { upstreamError } from "./upstreamError.ts";
export { upstreamErrorCodes } from "./upstreamErrorCodes.ts";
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
