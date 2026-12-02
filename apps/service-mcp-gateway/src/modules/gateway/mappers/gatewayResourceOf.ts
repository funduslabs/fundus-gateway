import type { GatewayResource } from "../interfaces/GatewayResource.ts";
import type { GatewayRow } from "../interfaces/GatewayRow.ts";

/** Turns a gateway row into its `gateways` resource; the ZedToken never leaves the gateway (ADR G-0012 §6.5). */
export function gatewayResourceOf(row: GatewayRow): GatewayResource {
  return { type: "gateways", id: row.id, attributes: { createdAt: row.createdAt.toISOString() } };
}
