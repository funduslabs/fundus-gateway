import type { InferSelectModel } from "drizzle-orm";
import type { gatewayTenant } from "../../../tables/gatewayTenant.ts";

/** A row of `gateway_tenant`: the gateway of one tenant. */
export interface IGatewayRow extends InferSelectModel<typeof gatewayTenant> {}
