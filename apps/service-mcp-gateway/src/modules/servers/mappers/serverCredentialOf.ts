import type { ServerCredential } from "../interfaces/ServerCredential.ts";
import type { credentialInjections } from "../serverConstants.ts";

/** The configured credential of a server row; `undefined` while none is configured. */
export function serverCredentialOf(row: {
  readonly credentialReference: string | null;
  readonly credentialInjection: string | null;
  readonly credentialHeaderName: string | null;
}): ServerCredential | undefined {
  if (row.credentialReference === null || row.credentialInjection === null) return undefined;
  return {
    reference: row.credentialReference,
    injection: row.credentialInjection as (typeof credentialInjections)[number],
    headerName: row.credentialHeaderName,
  };
}
