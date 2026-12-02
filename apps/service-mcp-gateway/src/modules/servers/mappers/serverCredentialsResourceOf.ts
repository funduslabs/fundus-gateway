import type { ServerCredentialsResource } from "../interfaces/ServerCredentialsResource.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";

/**
 * Turns a server row into its `server-credentials` resource: the mode and
 * how its credential is found and sent. It holds a reference, never a
 * value (docs/api.md rule 5).
 */
export function serverCredentialsResourceOf(row: ServerRow): ServerCredentialsResource {
  return {
    type: "server-credentials",
    id: row.id,
    attributes: {
      mode: row.credentialMode as ServerCredentialsResource["attributes"]["mode"],
      reference: row.credentialReference,
      injection: row.credentialInjection as ServerCredentialsResource["attributes"]["injection"],
      headerName: row.credentialHeaderName,
      updatedAt: row.credentialUpdatedAt?.toISOString() ?? null,
    },
  };
}
