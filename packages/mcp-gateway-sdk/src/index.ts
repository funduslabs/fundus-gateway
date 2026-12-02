/**
 * @file Public API of `@funduslabs/mcp-gateway-sdk`: the hand-written
 * client of the gateway API (ADR G-0012 §11) on types generated from
 * `service-mcp-gateway/openapi/v1.json` and the JSON:API client core of
 * `@funduslabs/api-client`, with the browser transport of the console
 * (`moduleFetch`) and the bearer token transport of automation.
 * React hooks: `@funduslabs/mcp-gateway-sdk/react`.
 */
export { moduleFetch } from "@funduslabs/api-client";
export type { FetchFunction, ModuleFetchTransport, RequestOptions } from "@funduslabs/api-client";
export { createMcpGatewayClient } from "./createMcpGatewayClient.ts";
export type { BearerTokenTransport } from "./interfaces/BearerTokenTransport.ts";
export type { Caller } from "./interfaces/Caller.ts";
export type { Gateway } from "./interfaces/Gateway.ts";
export type { GatewayResource } from "./interfaces/GatewayResource.ts";
export type { GatewayTransport } from "./interfaces/GatewayTransport.ts";
export type { McpGatewayClient } from "./interfaces/McpGatewayClient.ts";
export type { McpGatewayClientInput } from "./interfaces/McpGatewayClientInput.ts";
export type { MeResource } from "./interfaces/MeResource.ts";
export type { ProvisionGatewayOptions } from "./interfaces/ProvisionGatewayOptions.ts";
export type { components, operations, paths } from "./openapi/v1.ts";
export { bearerToken } from "./transports/bearerToken.ts";
