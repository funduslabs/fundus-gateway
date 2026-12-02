import { isFundusError } from "@funduslabs/core";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { credentialUnavailable } from "../credentialUnavailable.ts";
import type { ServerCredential } from "../interfaces/ServerCredential.ts";

/** Visible ASCII with inner spaces: a value no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/**
 * Resolves a server's credential for one upstream request and returns it
 * as the headers to send (ADR 0019 §3, §4): `Authorization: Bearer
 * <value>`, or the value in its named header. The value is resolved for
 * the server's tenant each time and lives only in the returned headers;
 * it is never logged, stored or answered. A reference that does not
 * resolve, or to a value no header can carry, is `credential_unavailable`
 * naming only the provider's code.
 */
export async function credentialHeadersOf(
  context: Pick<ApplicationContext, "secretResolver">,
  input: { readonly tenantId: string; readonly credential: ServerCredential; readonly signal?: AbortSignal },
): Promise<Readonly<Record<string, string>>> {
  let value: string;
  try {
    ({ value } = await context.secretResolver.resolve(input.credential.reference, {
      tenantId: input.tenantId,
      ...(input.signal === undefined ? {} : { signal: input.signal }),
    }));
  } catch (error) {
    throw credentialUnavailable(isFundusError(error) ? error.code : "secret_provider_failed");
  }
  if (!HEADER_VALUE.test(value)) throw credentialUnavailable("credential_invalid");
  return input.credential.injection === "authorization_bearer"
    ? { authorization: `Bearer ${value}` }
    : { [(input.credential.headerName ?? "").toLowerCase()]: value };
}
