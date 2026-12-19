import type { z } from "zod";
import type { gatewayConfigFieldsSchema } from "../schemas/gatewayConfigFieldsSchema.ts";

/** The `products.mcp-gateway` section as its fields read it, before the rules across its parts. */
export type IGatewayConfigFields = z.infer<typeof gatewayConfigFieldsSchema>;
