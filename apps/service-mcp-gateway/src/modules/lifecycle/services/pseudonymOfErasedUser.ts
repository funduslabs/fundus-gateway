import { isFundusError } from "@fundusstack/core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * The pseudonym of a user being erased, found in a transaction before the
 * erasure's. `@fundusstack/pseudonymization` offers no lookup
 * by user id, so `assign` finds it under the subject lock; for a user who
 * never had one it writes a mapping row that the erasure's `forget` deletes. `undefined` when the user was erased before (a
 * redelivery after the journal entry) or the tenant is being purged: then
 * no pseudonym leads to the person any more.
 */
export async function pseudonymOfErasedUser(
  context: Pick<ApplicationContext, "pseudonymizer">,
  transaction: TenantTransaction,
  userId: string,
): Promise<string | undefined> {
  try {
    return valueOf(
      await context.pseudonymizer.assign({
        sql: pseudonymSqlOf(transaction),
        tenantId: transaction.tenantId,
        userId,
      }),
    );
  } catch (error) {
    if (
      isFundusError(error) &&
      (error.code === "pseudonym_subject_erased" || error.code === "tenant_purged")
    ) {
      return undefined;
    }
    throw error;
  }
}
