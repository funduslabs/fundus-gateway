import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { credentialUnavailable } from "../../../errors/credentialUnavailable.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Checks that a pre-registered OAuth client's secret reference resolves now
 * for the caller's tenant; one that does not is `422` `credential_unavailable`. The resolved value is dropped.
 *
 * @param context - The request, with the caller's tenant and the client of the platform's secrets.
 * @param reference - The secret reference; the document schema accepts only references that parse.
 * @returns Nothing, or the `422` error.
 */
export async function checkClientSecretReference(
  context: IRequestContext,
  reference: string,
): Promise<IResult<void, IRequestError>> {
  const resolved = await context.secretResolver.resolve(reference, {
    tenantId: context.caller.tenantId,
    signal: context.request.signal,
  });
  return resolved.isOk ? ok(undefined) : err(credentialUnavailable(resolved.error.code));
}
