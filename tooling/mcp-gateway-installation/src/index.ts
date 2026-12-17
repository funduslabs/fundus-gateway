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
export type { AuthorizationServerMetadata } from "./interfaces/AuthorizationServerMetadata.ts";
export type { ConnectedClient } from "./interfaces/ConnectedClient.ts";
export type { HttpRequest } from "./interfaces/HttpRequest.ts";
export type { HttpResponse } from "./interfaces/HttpResponse.ts";
export type { InstallationError } from "./interfaces/InstallationError.ts";
