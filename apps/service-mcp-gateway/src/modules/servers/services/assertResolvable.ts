import { err, type IResult } from "@fundusstack/core";
import { parseGatewaySecretReference } from "../../../services/parseGatewaySecretReference.ts";
import { type IRequestError } from "@fundusstack/server";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { secretProviderMissing } from "../errors/secretProviderMissing.ts";
import { assertCredentialKind } from "../../../services/assertCredentialKind.ts";

/**
 * Checks that a provider resolves the reference's scheme and that a
 * dynamic secret is one of Vault, `422`
 * `secret_provider_missing` otherwise; and, with Vault configured, that a
 * `dynamic_secret` names a `dynamic` mount and a `secret_reference` none, `422` `secret_kind_mismatch` otherwise, so a stored
 * secret is never taken for a lease and no lease is issued that nothing
 * revokes.
 *
 * @param context - The request, with the gateway's configured secret schemes.
 * @param mode - The server's credential mode.
 * @param reference - The secret reference to check, already parsed by the document schema.
 * @returns Nothing when the reference can be resolved, else `secret_provider_missing` or `secret_kind_mismatch`.
 */
export function assertResolvable(
  context: IRequestContext,
  mode: string,
  reference: string,
): IResult<void, IRequestError> {
  // The document schema accepts only references that parse.
  const scheme = parseGatewaySecretReference(reference)?.scheme;
  if (mode === "dynamic_secret" && scheme !== "vault") {
    return err(
      secretProviderMissing("A dynamic secret is a secret of HashiCorp Vault: use a vault:// reference."),
    );
  }
  if (scheme === undefined || !context.secretSchemes.includes(scheme)) {
    return err(
      secretProviderMissing(`No secret provider of the gateway resolves ${scheme ?? "this"}:// references.`),
    );
  }
  return assertCredentialKind(context, mode, reference);
}
