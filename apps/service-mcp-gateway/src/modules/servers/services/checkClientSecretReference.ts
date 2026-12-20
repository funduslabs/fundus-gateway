import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import { credentialUnavailable } from "../../../errors/credentialUnavailable.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { assertResolvable } from "./assertResolvable.ts";

/**
 * Checks that a pre-registered OAuth client's secret reference resolves now
 * for the caller's tenant: without a secret provider it is `422`
 * `secret_provider_missing`, a reference that does not
 * resolve `422` `credential_unavailable`. The resolved value is dropped.
 *
 * @param context - The request, with the caller's tenant and the secret provider.
 * @param reference - The secret reference; the document schema accepts only references that parse.
 * @returns Nothing, or the `422` error.
 */
export async function checkClientSecretReference(
  context: IRequestContext,
  reference: string,
): Promise<IResult<void, IRequestError>> {
  const resolvable = assertResolvable(context);
  if (!resolvable.isOk) return resolvable;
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
