import { isFundusError } from "@funduslabs/core";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import type { AcquiredSecret } from "../../../shared/secrets/interfaces/AcquiredSecret.ts";
import { credentialUnavailable } from "../credentialUnavailable.ts";
import { assertCredentialKind } from "./assertCredentialKind.ts";
import type { CredentialHeaders } from "../interfaces/CredentialHeaders.ts";
import type { ServerCredential } from "../interfaces/ServerCredential.ts";

/** Visible ASCII with inner spaces: a value no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/**
 * Acquires a server's credential for one upstream operation, if its
 * reference still suits the server's mode, and returns it
 * as the headers to send (ADR 0019 §3, §4, ADR 0029 §3): `Authorization:
 * Bearer <value>`, or the value in its named header. The value is resolved,
 * or a dynamic secret issued, for the server's tenant each time and lives
 * only in the returned headers; it is never logged, stored or answered.
 * The caller releases it when the operation is over, which revokes a
 * dynamic secret's lease. A reference that does not resolve, or to a
 * value no header can carry, is `credential_unavailable` naming only the
 * provider's code.
 */
export async function credentialHeadersOf(
  context: Pick<ApplicationContext, "config" | "secrets">,
  input: {
    readonly tenantId: string;
    /** The server's credential mode, which the reference must suit (`assertCredentialKind`). */
    readonly mode: string;
    readonly credential: ServerCredential;
    readonly signal?: AbortSignal;
  },
): Promise<CredentialHeaders> {
  let acquired: AcquiredSecret;
  try {
    assertCredentialKind(context, input.mode, input.credential.reference);
    acquired = await context.secrets.acquire(input.credential.reference, {
      tenantId: input.tenantId,
      ...(input.signal === undefined ? {} : { signal: input.signal }),
    });
  } catch (error) {
    throw credentialUnavailable(isFundusError(error) ? error.code : "secret_provider_failed");
  }
  const { value, release } = acquired;
  if (!HEADER_VALUE.test(value)) {
    await release();
    throw credentialUnavailable("credential_invalid");
  }
  const headers =
    input.credential.injection === "authorization_bearer"
      ? { authorization: `Bearer ${value}` }
      : { [(input.credential.headerName ?? "").toLowerCase()]: value };
  return { headers, release };
}
