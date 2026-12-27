import { type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { loadFundusConfig } from "@fundusstack/server-sdk/config";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { z } from "zod";
import { gatewayConfigSchema } from "../schemas/gatewayConfigSchema.ts";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";

/**
 * The `products` section with the gateway's entry. Other products' entries
 * are left alone; `loadFundusConfig` reads only top-level sections, so the
 * gateway reads `products` and validates its own key.
 */
const productsSectionSchema = z.looseObject({ [SLUG]: gatewayConfigSchema });

/**
 * Reads `products.mcp-gateway` of `fundus.config.yaml` (the file named by
 * `FUNDUS_CONFIG`, else the one in the working directory) and fails fast
 * when it is invalid.
 *
 * @returns The gateway's configuration, or `invalid_config` when the file or its gateway entry is invalid.
 */
export function loadGatewayConfig(): IResult<IGatewayConfig, IError<"invalid_config">> {
  const config = loadFundusConfig({ schema: productsSectionSchema, section: "products" });
  return config.isOk ? ok(config.value[SLUG]) : config;
}
