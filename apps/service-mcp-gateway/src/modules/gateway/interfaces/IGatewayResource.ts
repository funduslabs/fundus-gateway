import type { z } from "zod";
import type { gatewaysAttributesSchema } from "../schemas/gatewaysAttributesSchema.ts";

/** A `gateways` resource object: the gateway of the caller's tenant. */
export interface IGatewayResource {
  /** Always `gateways`. */
  readonly type: "gateways";
  /** The gateway's id: the tenant id. */
  readonly id: string;
  /** When it was provisioned. */
  readonly attributes: z.infer<typeof gatewaysAttributesSchema>;
}
