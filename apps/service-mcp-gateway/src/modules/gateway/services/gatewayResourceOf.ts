import type { IGatewayResource } from "../interfaces/IGatewayResource.ts";
import type { IGatewayRow } from "../interfaces/IGatewayRow.ts";

/** Turns a gateway row into its `gateways` resource; the ZedToken never leaves the gateway. */
export function gatewayResourceOf(row: IGatewayRow): IGatewayResource {
  return { type: "gateways", id: row.id, attributes: { createdAt: row.createdAt.toISOString() } };
}
