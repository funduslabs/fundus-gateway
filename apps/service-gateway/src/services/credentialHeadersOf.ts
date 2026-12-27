import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { credentialUnavailable } from "../errors/credentialUnavailable.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { ICredentialHeaders } from "../interfaces/ICredentialHeaders.ts";
import type { IServerCredential } from "../interfaces/IServerCredential.ts";

/** Visible ASCII with inner spaces: a value no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** The code of a failed secret, or `secret_unavailable` for one that failed without a code of its own. */
function reasonOf(error: { readonly code: string }): string {
  return error.code === "internal" ? "secret_unavailable" : error.code;
}

/**
 * Gets a server's credential for one upstream operation and returns it
 * as the headers to send: `Authorization:
 * Bearer <value>`, or the value in its named header. The platform secret is
 * resolved for the server's tenant (`secretResolver`, from its memory for a
 * short time). The value lives only in the returned headers; it is
 * never logged, stored or answered. A reference that does not resolve, or a
 * value no header can carry, is `credential_unavailable` naming only the
 * code of the failure.
 *
 * @param context - The client of the platform's secrets.
 * @param input - The tenant's ID, the credential and a signal that cancels.
 * @returns The headers, or the error of a credential that is unavailable.
 */
export async function credentialHeadersOf(
  context: Pick<IApplicationContext, "secretResolver">,
  input: {
    readonly tenantId: string;
    readonly credential: IServerCredential;
    readonly signal?: AbortSignal;
  },
): Promise<IResult<ICredentialHeaders, IRequestError>> {
  const { credential } = input;
  const resolved = await context.secretResolver.resolve(credential.reference, {
    tenantId: input.tenantId,
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
  if (!resolved.isOk) return err(credentialUnavailable(reasonOf(resolved.error)));
  const { value } = resolved.value;
  if (!HEADER_VALUE.test(value)) return err(credentialUnavailable("credential_invalid"));
  const headers =
    credential.injection === "authorization_bearer"
      ? { authorization: `Bearer ${value}` }
      : { [(credential.headerName ?? "").toLowerCase()]: value };
  return ok({ headers });
}
