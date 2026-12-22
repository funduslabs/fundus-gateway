import type { IServerRow } from "../interfaces/IServerRow.ts";

/**
 * The platform secrets a server references, in any of its columns.
 *
 * @param row - The columns of the server that hold references.
 * @returns The references `secret://…`; empty without one.
 */
export function secretReferencesOf(
  row: Pick<IServerRow, "credentialReference" | "oauthClientSecretReference">,
): string[] {
  return [row.credentialReference, row.oauthClientSecretReference].filter((reference) => reference !== null);
}
