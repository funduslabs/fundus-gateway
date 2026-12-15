import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ConnectionListRow } from "../interfaces/ConnectionListRow.ts";
import { listConnectionRows } from "./listConnectionRows.ts";

/** One of a person's connections as `listConnections` shows it, or `undefined` when it is not theirs. */
export async function findOwnConnectionListRow(
  transaction: TenantTransaction,
  input: { readonly connectionId: string; readonly principalId: string },
): Promise<ConnectionListRow | undefined> {
  const [row] = await listConnectionRows(transaction, {
    ...input,
    serverIds: [],
    sort: [{ field: "id", direction: "ascending" }],
    limit: 1,
  });
  return row;
}
