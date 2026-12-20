import { attempt, err, type IResult, ok } from "@fundusstack/core";
import { parseGatewaySecretReference } from "../../../services/parseGatewaySecretReference.ts";
import type { IRequestError } from "@fundusstack/server";
import { credentialUnavailable } from "../../../errors/credentialUnavailable.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { secretProviderMissing } from "../errors/secretProviderMissing.ts";

/**
 * Checks that a pre-registered OAuth client's secret reference resolves now
 * for the caller's tenant: a scheme no secret provider of the gateway
 * resolves is `422` `secret_provider_missing`, a reference that does not
 * resolve `422` `credential_unavailable`. The resolved value is dropped.
 *
 * @param context - The request, with the caller's tenant and the secret providers.
 * @param reference - The secret reference; the document schema accepts only references that parse.
 * @returns Nothing, or the `422` error.
 */
export async function checkClientSecretReference(
  context: IRequestContext,
  reference: string,
): Promise<IResult<void, IRequestError>> {
  const scheme = parseGatewaySecretReference(reference)?.scheme;
  if (scheme === undefined || !context.secretSchemes.includes(scheme)) {
    return err(
      secretProviderMissing(`No secret provider of the gateway resolves ${scheme ?? "this"}:// references.`),
    );
  }
  const resolving = await attempt(() =>
    context.secretResolver.resolve(reference, {
      tenantId: context.caller.tenantId,
      signal: context.request.signal,
    }),
  );
  if (!resolving.isOk) {
    const { code } = requestErrorOf(resolving.error);
    return err(credentialUnavailable(code === "internal" ? "secret_provider_failed" : code));
  }
  if (!resolving.value.isOk) return err(credentialUnavailable(resolving.value.error.code));
  return ok(undefined);
}
