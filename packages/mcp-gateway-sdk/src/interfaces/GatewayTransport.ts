import type { ModuleFetchTransport } from "@fundusstack/api-client";
import type { BearerTokenTransport } from "./BearerTokenTransport.ts";

/**
 * How a client reaches the gateway, chosen when the client is created: `usePlatform().fetch` in the browser (`moduleFetch`)
 * or a platform token for automation (`bearerToken`).
 */
export type GatewayTransport = ModuleFetchTransport | BearerTokenTransport;
