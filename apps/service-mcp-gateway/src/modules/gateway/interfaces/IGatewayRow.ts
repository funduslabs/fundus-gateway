import type { gatewayTenant } from "../../../tables/gatewayTenant.ts";

/** A row of `gateway_tenant`: the gateway of one tenant. */
export type IGatewayRow = typeof gatewayTenant.$inferSelect;
