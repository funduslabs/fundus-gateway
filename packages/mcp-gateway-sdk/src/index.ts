/**
 * @file Public API of `@funduslabs/mcp-gateway-sdk`: the hand-written
 * client of the gateway API (ADR G-0012 §11) on types generated from
 * `service-mcp-gateway/openapi/v1.json`, with the browser transport of the
 * console (`moduleFetch`) and the bearer token transport of automation.
 * React hooks: `@funduslabs/mcp-gateway-sdk/react`.
 */
export { moduleFetch } from "@funduslabs/platform-sdk";
export type { ModuleFetchTransport } from "@funduslabs/platform-sdk";
export { createMcpGatewayClient } from "./createMcpGatewayClient.ts";
export type { BearerTokenTransport } from "./interfaces/BearerTokenTransport.ts";
export type { Caller } from "./interfaces/Caller.ts";
export type { FetchFunction } from "./interfaces/FetchFunction.ts";
export type { GatewayPage } from "./interfaces/GatewayPage.ts";
export type { GatewayTransport } from "./interfaces/GatewayTransport.ts";
export type { ListInput } from "./interfaces/ListInput.ts";
export type { ListOperations } from "./interfaces/ListOperations.ts";
export type { McpGatewayClient } from "./interfaces/McpGatewayClient.ts";
export type { McpGatewayClientInput } from "./interfaces/McpGatewayClientInput.ts";
export type { MeResource } from "./interfaces/MeResource.ts";
export type { PageCursor } from "./interfaces/PageCursor.ts";
export type { RequestOptions } from "./interfaces/RequestOptions.ts";
export type { components, operations, paths } from "./openapi/v1.ts";
export { bearerToken } from "./transports/bearerToken.ts";
