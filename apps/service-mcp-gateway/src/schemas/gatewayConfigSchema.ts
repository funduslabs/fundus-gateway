import type { z } from "zod";
import type { IGatewayConfigFields } from "../interfaces/IGatewayConfigFields.ts";
import { gatewayConfigFieldsSchema } from "./gatewayConfigFieldsSchema.ts";

/**
 * An https way out and the platform's internal address need `http.tls`: both are served over mutual TLS only.
 *
 * @param config - The gateway's section.
 * @param context - The refinement's context, which takes the issues.
 */
function checkMutualTls(config: IGatewayConfigFields, context: z.RefinementCtx): void {
  if (URL.parse(config.wayOut.url)?.protocol === "https:" && config.http.tls === undefined) {
    context.addIssue({
      code: "custom",
      path: ["wayOut", "url"],
      message: "Needs http.tls: an https way out is served over mutual TLS only.",
    });
  }
  if (config.platform.internalUrl !== undefined && config.http.tls === undefined) {
    context.addIssue({
      code: "custom",
      path: ["platform", "internalUrl"],
      message: "Needs http.tls: the platform answers its internal address over mutual TLS only.",
    });
  }
}

/**
 * zod schema of the gateway's own section with the rules across its parts:
 * an https way out and the platform's internal address need `http.tls`.
 */
export const gatewayConfigSchema = gatewayConfigFieldsSchema.superRefine((config, context) => {
  checkMutualTls(config, context);
});
