import type { z } from "zod";
import type { gatewayConfigSchema } from "../schemas/gatewayConfigSchema.ts";

/** The validated `products.gateway` section of `fundus.config.yaml`. */
export type IGatewayConfig = z.infer<typeof gatewayConfigSchema>;
