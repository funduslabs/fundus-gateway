import { err, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { IAcquiredSecret } from "../interfaces/IAcquiredSecret.ts";
import { credentialUnavailable } from "../errors/credentialUnavailable.ts";
import { storedSecretBindingOf } from "./storedSecretBindingOf.ts";
import { assertCredentialKind } from "./assertCredentialKind.ts";
import type { ICredentialHeaders } from "../interfaces/ICredentialHeaders.ts";
import type { IServerCredential } from "../interfaces/IServerCredential.ts";

/** Visible ASCII with inner spaces: a value no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** Nothing to give back: a credential without a lease. */
const keep = async (): Promise<void> => {};

/** The `credential_unavailable` of a secret provider's or the stored secrets' failure, naming only its code. */
/** The provider's code of a failed secret, or `secret_provider_failed` for one that failed without a code of its own. */
function reasonOf(error: IRequestError): string {
  return error.code === "internal" ? "secret_provider_failed" : error.code;
}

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
 * that does not decrypt, or a value no header can carry, is
 * `credential_unavailable` naming only the provider's code.
 *
 * @param context - The configuration, the secret providers and the stored secrets.
 * @param input - The tenant's ID, the server, its credential mode and credential, and a signal that cancels.
 * @returns The headers and the function that releases the value, or the error of a credential that is unavailable.
 */
export async function credentialHeadersOf(
  context: Pick<IApplicationContext, "config" | "secrets" | "storedSecrets">,
  input: {
    readonly tenantId: string;
    /** The server whose credential it is: its stored secret is bound to its id and URL. */
    readonly server: { readonly id: string; readonly url: string };
    /** The server's credential mode, which the reference must suit (`assertCredentialKind`). */
    readonly mode: string;
    readonly credential: IServerCredential;
    readonly signal?: AbortSignal;
  },
): Promise<IResult<ICredentialHeaders, IRequestError>> {
  const acquired = await acquire(context, input);
  if (!acquired.isOk) return acquired;
  const { value, release } = acquired.value;
  if (!HEADER_VALUE.test(value)) {
    await release();
    return err(credentialUnavailable("credential_invalid"));
  }
  const headers =
    input.credential.injection === "authorization_bearer"
      ? { authorization: `Bearer ${value}` }
      : { [(input.credential.headerName ?? "").toLowerCase()]: value };
  return ok({ headers, release });
}

/** The value of the credential: its stored secret decrypted, or its reference resolved. */
async function acquire(
  context: Pick<IApplicationContext, "config" | "secrets" | "storedSecrets">,
  input: Parameters<typeof credentialHeadersOf>[1],
): Promise<IResult<IAcquiredSecret, IRequestError>> {
  const { credential } = input;
  const { ciphertext } = credential;
  if (ciphertext !== null) {
    const value = await context.storedSecrets.decrypt({
      tenantId: input.tenantId,
      ciphertext,
      associatedData: storedSecretBindingOf(input.server),
    });
    return value.isOk
      ? ok({ value: value.value, release: keep })
      : err(credentialUnavailable(reasonOf(value.error)));
  }
  // A configured credential holds either the stored secret or the reference.
  const reference = credential.reference ?? "";
  const kind = assertCredentialKind(context, input.mode, reference);
  if (!kind.isOk) return err(credentialUnavailable(kind.error.code));
  const acquired = await context.secrets.acquire(reference, {
    tenantId: input.tenantId,
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
  return acquired.isOk ? acquired : err(credentialUnavailable(reasonOf(acquired.error)));
}
