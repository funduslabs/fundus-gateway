import type { GatewayDatabase } from "./GatewayDatabase.ts";

/**
 * One open Drizzle transaction of the application role.
 */
export type GatewayTransaction = Parameters<Parameters<GatewayDatabase["transaction"]>[0]>[0];
