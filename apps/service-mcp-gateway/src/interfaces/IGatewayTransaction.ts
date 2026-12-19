import type { IGatewayDatabase } from "./IGatewayDatabase.ts";

/**
 * One open Drizzle transaction of the application role.
 */
export type IGatewayTransaction = Parameters<Parameters<IGatewayDatabase["transaction"]>[0]>[0];
