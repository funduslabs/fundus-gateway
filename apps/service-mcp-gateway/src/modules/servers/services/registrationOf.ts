import { type IResult, ok } from "@fundusstack/core";
import { type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITemplateRegistration } from "../../../interfaces/ITemplateRegistration.ts";
import { resolveTemplateRegistration } from "../../../services/resolveTemplateRegistration.ts";
import type { serversCreateDocumentSchema } from "../schemas/serversCreateDocumentSchema.ts";
import type { CREDENTIAL_MODES } from "../../../constants/CREDENTIAL_MODES.ts";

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
): IResult<
  {
    readonly name: string;
    readonly description: string;
    readonly url: string;
    readonly prefix: string;
    readonly owner: typeof requested.owner;
    readonly credentialMode: (typeof CREDENTIAL_MODES)[number];
    readonly oauth: ITemplateRegistration["oauth"];
    readonly template: ITemplateRegistration["template"] | undefined;
  },
  RequestError
> {
  const resolved =
    requested.template === undefined
      ? ok(undefined)
      : resolveTemplateRegistration(context.templates, requested.template);
  if (!resolved.isOk) return resolved;
  const fromTemplate = resolved.value;
  // The document schema requires these without a template.
  const url = fromTemplate?.url ?? requested.url ?? "";
  return ok({
    name: requested.name ?? fromTemplate?.name ?? "",
    description: requested.description ?? fromTemplate?.description ?? "",
    url,
    prefix: requested.prefix ?? fromTemplate?.prefix ?? "",
    owner: requested.owner,
    credentialMode: fromTemplate?.credentialMode ?? requested.credentialMode ?? "none",
    oauth: fromTemplate?.oauth ?? null,
    template: fromTemplate?.template,
  });
}
