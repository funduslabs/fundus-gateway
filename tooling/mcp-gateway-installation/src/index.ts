/**
 * @file Public API of `@fundusstack/mcp-gateway-installation`: a client of a
 * running installation, as a browser and an MCP client reach it, for the
 * benchmark of the call path (`apps/service-mcp-gateway/bench/call-path`)
 * and the seed of the local demo (`scripts/demo`).
 */
export { callApi } from "./callApi.ts";
export { connectClient } from "./connectClient.ts";
export { CookieJar } from "./CookieJar.ts";
export { environment } from "./environment.ts";
export { expectStatus } from "./expectStatus.ts";
export { readMail, skipMails } from "./mailpit.ts";
export { pkce } from "./pkce.ts";
export { sendMcpRequest } from "./sendMcpRequest.ts";
export { sendRequest } from "./sendRequest.ts";
export { signIn } from "./signIn.ts";
export { totpOf } from "./totpOf.ts";
export type { IAuthorizationServerMetadata } from "./interfaces/IAuthorizationServerMetadata.ts";
export type { IConnectedClient } from "./interfaces/IConnectedClient.ts";
export type { IHttpRequest } from "./interfaces/IHttpRequest.ts";
export type { IHttpResponse } from "./interfaces/IHttpResponse.ts";
export type { IInstallationError } from "./interfaces/IInstallationError.ts";
export type { ISendMcpRequestArgs } from "./interfaces/ISendMcpRequestArgs.ts";
