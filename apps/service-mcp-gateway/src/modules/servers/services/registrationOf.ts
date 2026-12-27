import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { type IRequestError } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IServerRegistration } from "../interfaces/IServerRegistration.ts";
import { resolveTemplateRegistration } from "../../../services/resolveTemplateRegistration.ts";
import type { serversCreateDocumentSchema } from "../schemas/serversCreateDocumentSchema.ts";

/**
 * The registration as requested, with what a template gives filled in.
 *
 * @param context - The request, with the loaded template catalog.
 * @param requested - The attributes of the `createServer` document, with the optional template.
 * @returns The registration's attributes, credential mode, OAuth and template, or the template's error.
 */
export function registrationOf(
  context: IRequestContext,
  requested: z.output<typeof serversCreateDocumentSchema>["data"]["attributes"],
): IResult<IServerRegistration, IRequestError> {
  if (requested.template === undefined) return ok(withoutTemplate(requested));
  const resolved = resolveTemplateRegistration(context.templates, requested.template);
  if (!resolved.isOk) return resolved;
  const fromTemplate = resolved.value;
  return ok({
    name: requested.name ?? fromTemplate.name,
    description: requested.description ?? fromTemplate.description,
    url: fromTemplate.url,
    prefix: requested.prefix ?? fromTemplate.prefix,
    owner: requested.owner,
    credentialMode: fromTemplate.credentialMode,
    oauth: fromTemplate.oauth,
    template: fromTemplate.template,
  });
}

/**
 * The registration of a server without a template, as requested.
 *
 * @param requested - The attributes of the `createServer` document.
 * @returns The registration, `none` as credential mode by default.
 */
function withoutTemplate(
  requested: z.output<typeof serversCreateDocumentSchema>["data"]["attributes"],
): IServerRegistration {
  // The document schema requires these without a template.
  return {
    name: requested.name ?? "",
    description: requested.description ?? "",
    url: requested.url ?? "",
    prefix: requested.prefix ?? "",
    owner: requested.owner,
    credentialMode: requested.credentialMode ?? "none",
    oauth: null,
    template: undefined,
  };
}
