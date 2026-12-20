import { err, type IResult, ok } from "@fundusstack/core";
import { type IRequestError } from "@fundusstack/server";
import type { z } from "zod";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { credentialsNotConfigurable } from "../errors/credentialsNotConfigurable.ts";
import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { serverCredentialsUpdateDocumentSchema } from "../schemas/serverCredentialsUpdateDocumentSchema.ts";
import { referencedCredentialModes } from "../constants/referencedCredentialModes.ts";
import { STORED_CREDENTIAL_MODE } from "../constants/STORED_CREDENTIAL_MODE.ts";
import { storedSecretBindingOf } from "../../../services/storedSecretBindingOf.ts";

/**
 * The configuration a request asks for, `null` to remove it: a reference
 * as it is, a secret encrypted for the server (`storedSecretBindingOf`).
 * `409` `credentials_not_configurable` when the server's mode has no such
 * credential.
 *
 * @param context - The request, with the caller's tenant and the encryption of stored secrets.
 * @param input - The server's row as it is and the attributes of the update document.
 * @returns The requested configuration or `null`, or `409` or the encryption's error.
 */
export async function requestedCredentialOf(
  context: IRequestContext,
  input: {
    readonly current: IServerRow;
    readonly attributes: z.output<typeof serverCredentialsUpdateDocumentSchema>["data"]["attributes"];
  },
): Promise<IResult<IServerCredential | null, IRequestError>> {
  const { current, attributes } = input;
  // The document schema requires the injection with a reference or a secret, and the header name exactly with `header`.
  const injection = attributes.injection ?? "authorization_bearer";
  const headerName = attributes.injection === "header" ? (attributes.headerName ?? null) : null;
  if (attributes.secret !== undefined) {
    return storedCredentialOf(context, { current, secret: attributes.secret, injection, headerName });
  }
  if (!referencedCredentialModes.includes(current.credentialMode)) {
    return err(credentialsNotConfigurable(current.credentialMode, "reference"));
  }
  if (attributes.reference === null || attributes.reference === undefined) return ok(null);
  return ok({ reference: attributes.reference, ciphertext: null, injection, headerName });
}

/**
 * The configuration of a stored secret, encrypted for the server; `null` removes it.
 *
 * @param context - The request, with the caller's tenant and the encryption of stored secrets.
 * @param input - The server's row as it is, the secret or `null`, and how it is injected.
 * @returns The requested configuration or `null`, or `409` or the encryption's error.
 */
async function storedCredentialOf(
  context: IRequestContext,
  input: {
    readonly current: IServerRow;
    readonly secret: string | null;
    readonly injection: IServerCredential["injection"];
    readonly headerName: string | null;
  },
): Promise<IResult<IServerCredential | null, IRequestError>> {
  const { current, secret, injection, headerName } = input;
  if (current.credentialMode !== STORED_CREDENTIAL_MODE) {
    return err(credentialsNotConfigurable(current.credentialMode, "secret"));
  }
  if (secret === null) return ok(null);
  const ciphertext = await context.storedSecrets.encrypt({
    tenantId: context.caller.tenantId,
    plaintext: secret,
    associatedData: storedSecretBindingOf(current),
  });
  if (!ciphertext.isOk) return ciphertext;
  return ok({ reference: null, ciphertext: ciphertext.value, injection, headerName });
}
