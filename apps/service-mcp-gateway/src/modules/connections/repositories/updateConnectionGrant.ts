import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import { and, eq, sql } from "drizzle-orm";
import type { OAuthGrant } from "@fundusstack/secrets";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import { grantColumnsOf } from "../mappers/grantColumnsOf.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/** Stores a renewed grant of a connection of the transaction's tenant and returns the row. */
export async function updateConnectionGrant(
  transaction: TenantTransaction,
  input: { readonly id: string; readonly grant: OAuthGrant },
): Promise<IResult<ConnectionRow, RequestError>> {
  return rowOf(
    await transaction.database
      .update(connectionsConnection)
      .set({ ...grantColumnsOf(input.grant), updatedAt: sql`now()` })
      .where(
        and(eq(connectionsConnection.tenantId, transaction.tenantId), eq(connectionsConnection.id, input.id)),
      )
      .returning(),
    `The connection ${input.id} was not updated.`,
  );
}
