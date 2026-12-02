import type { ModuleFetchTransport } from "@funduslabs/platform-sdk";
import type { BearerTokenTransport } from "./BearerTokenTransport.ts";

/**
 * How a client reaches the gateway, chosen when the client is created
 * (ADR G-0012 §11.3): `usePlatform().fetch` in the browser (`moduleFetch`)
 * or a platform token for automation (`bearerToken`).
 */
export type GatewayTransport = ModuleFetchTransport | BearerTokenTransport;
