import { isFundusError } from "@funduslabs/core";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import type { AcquiredSecret } from "../../../shared/secrets/interfaces/AcquiredSecret.ts";
import { credentialUnavailable } from "../credentialUnavailable.ts";
import { secretStorageUnavailable } from "../secretStorageUnavailable.ts";
import { storedSecretBindingOf } from "../mappers/storedSecretBindingOf.ts";
import { assertCredentialKind } from "./assertCredentialKind.ts";
import type { CredentialHeaders } from "../interfaces/CredentialHeaders.ts";
import type { ServerCredential } from "../interfaces/ServerCredential.ts";

/** Visible ASCII with inner spaces: a value no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** Nothing to give back: a credential without a lease. */
const keep = async (): Promise<void> => {};

/**
 * Acquires a server's credential for one upstream operation, if its
 * reference still suits the server's mode, and returns it
 * as the headers to send: `Authorization:
 * Bearer <value>`, or the value in its named header. The value is resolved,
 * or a dynamic secret issued, for the server's tenant each time; a stored
 * secret is decrypted with the data key of the server's tenant, bound to the
 * server and its URL. The value lives only in the returned headers; it is
 * never logged, stored or answered.
 * The caller releases it when the operation is over, which revokes a
 * dynamic secret's lease. A reference that does not resolve, a stored secret
 * that does not decrypt (`secret_storage_unavailable` without
 * `keyManagement`), or a value no header can carry, is
 * `credential_unavailable` naming only the provider's code.
 */
export async function credentialHeadersOf(
  context: Pick<ApplicationContext, "config" | "secrets" | "storedSecrets">,
  input: {
    readonly tenantId: string;
    /** The server whose credential it is: its stored secret is bound to its id and URL. */
    readonly server: { readonly id: string; readonly url: string };
    /** The server's credential mode, which the reference must suit (`assertCredentialKind`). */
    readonly mode: string;
    readonly credential: ServerCredential;
    readonly signal?: AbortSignal;
  },
): Promise<CredentialHeaders> {
  let acquired: AcquiredSecret;
  try {
    acquired = await acquire(context, input);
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

/** The value of the credential: its stored secret decrypted, or its reference resolved. */
async function acquire(
  context: Pick<ApplicationContext, "config" | "secrets" | "storedSecrets">,
  input: Parameters<typeof credentialHeadersOf>[1],
): Promise<AcquiredSecret> {
  const { credential } = input;
  if (credential.ciphertext !== null) {
    if (context.storedSecrets === undefined) throw secretStorageUnavailable();
    const value = await context.storedSecrets.decrypt({
      tenantId: input.tenantId,
      ciphertext: credential.ciphertext,
      associatedData: storedSecretBindingOf(input.server),
    });
    return { value, release: keep };
  }
  // A configured credential holds either the stored secret or the reference.
  const reference = credential.reference ?? "";
  assertCredentialKind(context, input.mode, reference);
  return context.secrets.acquire(reference, {
    tenantId: input.tenantId,
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
}
