/**
 * @file Test support of `@fundusstack/mcp-gateway-upstream`: the stub MCP
 * server every feature that reaches an upstream server runs against, and
 * the stub OAuth authorization server of servers people connect to, and the
 * stub of the way out of `service-gateway` the gateway calls them through.
 */
export { startStubAuthorizationServer } from "./startStubAuthorizationServer.ts";
export { startStubMcpServer } from "./startStubMcpServer.ts";
export { startStubWayOut } from "./startStubWayOut.ts";
export type { StubAnswer } from "./interfaces/StubAnswer.ts";
export type { StubAuthorizationServer } from "./interfaces/StubAuthorizationServer.ts";
export type { StubAuthorizationServerInput } from "./interfaces/StubAuthorizationServerInput.ts";
export type { StubClient } from "./interfaces/StubClient.ts";
export type { StubMcpServer } from "./interfaces/StubMcpServer.ts";
export type { StubMcpServerInput } from "./interfaces/StubMcpServerInput.ts";
export type { StubRequest } from "./interfaces/StubRequest.ts";
export type { StubTokenRequest } from "./interfaces/StubTokenRequest.ts";
export type { StubTool } from "./interfaces/StubTool.ts";
export type { StubWayOut } from "./interfaces/StubWayOut.ts";
export type { StubWayOutCall } from "./interfaces/StubWayOutCall.ts";
export type { StubWayOutInput } from "./interfaces/StubWayOutInput.ts";
