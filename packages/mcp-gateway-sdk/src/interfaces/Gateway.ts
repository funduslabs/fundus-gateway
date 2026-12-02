import type { operations } from "../openapi/v1.ts";

/** The attributes of a `gateways` resource, as the contract describes them. */
type GatewayAttributes =
  operations["provisionGateway"]["responses"][201]["content"]["application/vnd.api+json"]["data"]["attributes"];

/** The gateway of the caller's tenant (`gateways`): its id is the tenant id. */
export type Gateway = { readonly id: string } & Readonly<GatewayAttributes>;
