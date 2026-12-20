import { err, type IResult, ok } from "@fundusstack/core";
import { parseGatewaySecretReference } from "../../../services/parseGatewaySecretReference.ts";
import { type IRequestError } from "@fundusstack/server";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { secretProviderMissing } from "../errors/secretProviderMissing.ts";

/**
 * Checks that a provider resolves the reference's scheme, `422`
 * `secret_provider_missing` otherwise.
 *
 * @param context - The request, with the gateway's configured secret schemes.
 * @param reference - The secret reference to check, already parsed by the document schema.
 * @returns Nothing when the reference can be resolved, else `secret_provider_missing`.
 */
export function assertResolvable(context: IRequestContext, reference: string): IResult<void, IRequestError> {
  // The document schema accepts only references that parse.
  const scheme = parseGatewaySecretReference(reference)?.scheme;
  if (scheme === undefined || !context.secretSchemes.includes(scheme)) {
    return err(
      secretProviderMissing(`No secret provider of the gateway resolves ${scheme ?? "this"}:// references.`),
    );
  }
  return ok(undefined);
}
