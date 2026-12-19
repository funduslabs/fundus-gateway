import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IConnectionListRow } from "../interfaces/IConnectionListRow.ts";
import { listConnectionRows } from "./listConnectionRows.ts";

/**
 * One of a person's connections as `listConnections` shows it, or `undefined` when it is not theirs.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The connection's ID and the person's ID.
 * @returns The connection with its server's name and usability, or undefined if it is not the person's.
 */
export async function findOwnConnectionListRow(
  transaction: ITenantTransaction,
  input: { readonly connectionId: string; readonly principalId: string },
): Promise<IConnectionListRow | undefined> {
  const [row] = await listConnectionRows(transaction, {
    ...input,
    serverIds: [],
    sort: [{ field: "id", direction: "ascending" }],
    limit: 1,
  });
  return row;
}
