import type { IModuleFetchTransport } from "@fundusstack/platform-sdk/api";
import type { IBearerTokenTransport } from "./IBearerTokenTransport.ts";

/**
 * How a client reaches the gateway, chosen when the client is created: `usePlatform().fetch` in the browser (`moduleFetch`)
 * or a platform token for automation (`bearerToken`).
 */
export type IGatewayTransport = IModuleFetchTransport | IBearerTokenTransport;
