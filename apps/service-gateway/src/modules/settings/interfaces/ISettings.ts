import type { gatewayTenant } from "../../../tables/gatewayTenant.ts";

/** The settings of a tenant's gateway, as `gateway_tenant` stores them. */
export type ISettings = Pick<typeof gatewayTenant.$inferSelect, "isSecondApproverRequired">;
