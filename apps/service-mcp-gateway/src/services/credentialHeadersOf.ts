import { err, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { credentialUnavailable } from "../errors/credentialUnavailable.ts";
import { storedSecretBindingOf } from "./storedSecretBindingOf.ts";
import type { ICredentialHeaders } from "../interfaces/ICredentialHeaders.ts";
import type { IServerCredential } from "../interfaces/IServerCredential.ts";

/** Visible ASCII with inner spaces: a value no header can be split or smuggled with. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** The provider's code of a failed secret, or `secret_provider_failed` for one that failed without a code of its own. */
function reasonOf(error: { readonly code: string }): string {
  return error.code === "internal" ? "secret_provider_failed" : error.code;
}

/**
 * Gets a server's credential for one upstream operation and returns it
 * as the headers to send: `Authorization:
 * Bearer <value>`, or the value in its named header. The value is resolved
 * for the server's tenant each time; a stored
 * secret is decrypted with the data key of the server's tenant, bound to the
 * server and its URL. The value lives only in the returned headers; it is
 * never logged, stored or answered. A reference that does not resolve, a stored secret
 * that does not decrypt, or a value no header can carry, is
 * `credential_unavailable` naming only the provider's code.
 *
 * @param context - The secret providers and the stored secrets.
 * @param input - The tenant's ID, the server, its credential and a signal that cancels.
 * @returns The headers, or the error of a credential that is unavailable.
 */
export async function credentialHeadersOf(
  context: Pick<IApplicationContext, "secretResolver" | "storedSecrets">,
  input: {
    readonly tenantId: string;
    /** The server whose credential it is: its stored secret is bound to its id and URL. */
    readonly server: { readonly id: string; readonly url: string };
    readonly credential: IServerCredential;
    readonly signal?: AbortSignal;
  },
): Promise<IResult<ICredentialHeaders, IRequestError>> {
  const value = await valueOf(context, input);
  if (!value.isOk) return value;
  if (!HEADER_VALUE.test(value.value)) return err(credentialUnavailable("credential_invalid"));
  const headers =
    input.credential.injection === "authorization_bearer"
      ? { authorization: `Bearer ${value.value}` }
      : { [(input.credential.headerName ?? "").toLowerCase()]: value.value };
  return ok({ headers });
}

/** The value of the credential: its stored secret decrypted, or its reference resolved. */
async function valueOf(
  context: Pick<IApplicationContext, "secretResolver" | "storedSecrets">,
  input: Parameters<typeof credentialHeadersOf>[1],
): Promise<IResult<string, IRequestError>> {
  const { credential } = input;
  const { ciphertext } = credential;
  if (ciphertext !== null) {
    const value = await context.storedSecrets.decrypt({
      tenantId: input.tenantId,
      ciphertext,
      associatedData: storedSecretBindingOf(input.server),
    });
    return value.isOk ? ok(value.value) : err(credentialUnavailable(reasonOf(value.error)));
  }
  // A configured credential holds either the stored secret or the reference.
  const resolved = await context.secretResolver.resolve(credential.reference ?? "", {
    tenantId: input.tenantId,
    ...(input.signal === undefined ? {} : { signal: input.signal }),
  });
  return resolved.isOk ? ok(resolved.value.value) : err(credentialUnavailable(reasonOf(resolved.error)));
}
