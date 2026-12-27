import type { operations } from "../generated/v1.ts";

/**
 * The gateway of the caller's tenant (`gateways`): its id is the tenant id,
 * with the attributes as the contract describes them.
 */
export type IGateway = { readonly id: string } & Readonly<
  operations["createGateway"]["responses"][201]["content"]["application/vnd.api+json"]["data"]["attributes"]
>;
