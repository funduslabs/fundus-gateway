import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ReidentificationRow } from "../interfaces/ReidentificationRow.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/** Inserts a `requested` re-identification of the transaction's tenant with its deadline. */
export async function insertReidentification(
  transaction: TenantTransaction,
  input: {
    readonly id: string;
    readonly approvalId: string;
    readonly pseudonym: string;
    readonly auditRecordIds: readonly string[];
    readonly requesterId: string;
    readonly createdAt: Date;
    readonly dueAt: Date;
  },
): Promise<IResult<ReidentificationRow, RequestError>> {
  const { tenantId, database } = transaction;
  const row = rowOf(
    await database
      .insert(reidentificationsRequest)
      .values({
        tenantId,
        id: input.id,
        approvalId: input.approvalId,
        pseudonym: input.pseudonym,
        auditRecordIds: [...input.auditRecordIds],
        requesterId: input.requesterId,
        status: "requested",
        createdAt: input.createdAt,
      })
      .returning(),
    "The re-identification was not inserted.",
  );
  if (!row.isOk) return row;
  await database
    .insert(reidentificationsDeadline)
    .values({ tenantId, reidentificationId: row.value.id, dueAt: input.dueAt, openedAt: input.createdAt });
  return row;
}
