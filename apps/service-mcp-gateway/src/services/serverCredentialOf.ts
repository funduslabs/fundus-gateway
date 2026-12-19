import type { IServerCredential } from "../interfaces/IServerCredential.ts";
import type { CREDENTIAL_INJECTIONS } from "../constants/CREDENTIAL_INJECTIONS.ts";

/**
 * The configured credential of a server row; `undefined` while none is configured.
 *
 * @param row - The server's credential columns: reference, encrypted secret, injection and header name.
 * @returns The credential, or `undefined` without a reference or secret, or without an injection.
 */
export function serverCredentialOf(row: {
  readonly credentialReference: string | null;
  readonly credentialSecret: string | null;
  readonly credentialInjection: (typeof CREDENTIAL_INJECTIONS)[number] | null;
  readonly credentialHeaderName: string | null;
}): IServerCredential | undefined {
  if (
    (row.credentialReference === null && row.credentialSecret === null) ||
    row.credentialInjection === null
  ) {
    return undefined;
  }
  return {
    reference: row.credentialReference,
    ciphertext: row.credentialSecret,
    injection: row.credentialInjection,
    headerName: row.credentialHeaderName,
  };
}
