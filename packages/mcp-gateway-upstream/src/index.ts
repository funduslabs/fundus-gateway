/**
 * @file Public API of `@funduslabs/mcp-gateway-upstream`: the gateway's
 * client for upstream MCP servers (ADR 0002 §6, §7). The stub MCP server
 * for tests is `@funduslabs/mcp-gateway-upstream/testing`.
 */
export { createUpstreamClient } from "./createUpstreamClient.ts";
export { createUpstreamGuard } from "./createUpstreamGuard.ts";
export { protocolVersion } from "./protocolVersion.ts";
export { upstreamErrorCodes } from "./upstreamErrorCodes.ts";
export type { ClientInfo } from "./interfaces/ClientInfo.ts";
export type { JsonRpcError } from "./interfaces/JsonRpcError.ts";
export type { ToolCall } from "./interfaces/ToolCall.ts";
export type { UpstreamClient } from "./interfaces/UpstreamClient.ts";
export type { UpstreamClientInput } from "./interfaces/UpstreamClientInput.ts";
export type { UpstreamErrorCode } from "./interfaces/UpstreamErrorCode.ts";
export type { UpstreamGuard } from "./interfaces/UpstreamGuard.ts";
export type { UpstreamGuardInput } from "./interfaces/UpstreamGuardInput.ts";
export type { UpstreamLimits } from "./interfaces/UpstreamLimits.ts";
export type { UpstreamOutcome } from "./interfaces/UpstreamOutcome.ts";
export type { UpstreamRequestOptions } from "./interfaces/UpstreamRequestOptions.ts";
export type { UpstreamServer } from "./interfaces/UpstreamServer.ts";
export type { UpstreamTool } from "./interfaces/UpstreamTool.ts";
