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
 * The domain of the demos is another one than the platform's, reached the same way, as the platform itself demands:
 * at or above it, every host of the platform would count as a demo.
 *
 * @param config - The gateway's section.
 * @param context - The refinement's context, which takes the issues.
 */
function checkDemoDomain({ platform }: IGatewayConfigFields, context: z.RefinementCtx): void {
  if (platform.demos === undefined) return;
  const demos = URL.parse(platform.demos.baseUrl);
  const base = URL.parse(platform.baseUrl);
  // A malformed URL is an issue of its own field.
  if (demos === null || base === null) return;
  const isApart = base.hostname !== demos.hostname && !base.hostname.endsWith(`.${demos.hostname}`);
  if (demos.protocol === base.protocol && isApart) return;
  context.addIssue({
    code: "custom",
    path: ["platform", "demos", "baseUrl"],
    message: "Must have the scheme of platform.baseUrl and a domain that baseUrl is neither at nor below.",
  });
}

/**
 * zod schema of the gateway's own section with the rules across its parts:
 * an https way out and the platform's internal address need `http.tls`, and
 * the demos have a domain of their own.
 */
export const gatewayConfigSchema = gatewayConfigFieldsSchema.superRefine((config, context) => {
  checkMutualTls(config, context);
  checkDemoDomain(config, context);
});
