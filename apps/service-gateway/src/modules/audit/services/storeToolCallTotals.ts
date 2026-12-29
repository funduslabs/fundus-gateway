import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import type { IAskedDay } from "../interfaces/IAskedDay.ts";
import type { IToolCallTotalsRow } from "../interfaces/IToolCallTotalsRow.ts";
import { countCallsOfPeople } from "../repositories/countCallsOfPeople.ts";
import { findToolCallTotals } from "../repositories/findToolCallTotals.ts";
import { insertToolCallTotals } from "../repositories/insertToolCallTotals.ts";
import { isWithheld } from "./isWithheld.ts";

/**
 * Counts the calls of the people and stores the answer, or reads the one a
 * concurrent request stored first.
 *
 * @param context - The request.
 * @param asked - The day and the digest of the people.
 * @param pseudonyms - The pseudonyms of the people.
 * @returns The stored answer of the day.
 */
export async function storeToolCallTotals(
  context: IRequestContext,
  asked: IAskedDay,
  pseudonyms: readonly string[],
): Promise<IResult<IToolCallTotalsRow, IRequestError>> {
  const { day, oldestDay, peopleDigest } = asked;
  return withTenantTransaction(context, async (transaction) => {
    const counts = await countCallsOfPeople(transaction, { day, pseudonyms });
    const answer = isWithheld(counts)
      ? { peopleDigest: null, successful: null, failed: null, blocked: null }
      : {
          peopleDigest,
          successful: counts.successful,
          failed: counts.failed,
          blocked: counts.blocked,
        };
    const row = { id: createUuidV7(), day, ...answer };
    const stored =
      (await insertToolCallTotals(transaction, { row, oldestDay })) ??
      (await findToolCallTotals(transaction, day));
    if (stored !== undefined) return ok(stored);
    return err({ code: "internal", detail: "The request could not be completed." });
  });
}
