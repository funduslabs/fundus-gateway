import type { z } from "zod";
import type { IToolCallTotalsRow } from "../interfaces/IToolCallTotalsRow.ts";
import type { toolCallTotalsDocumentSchema } from "../schemas/toolCallTotalsDocumentSchema.ts";

/**
 * The answer for a day: the stored totals for the people they count, and no
 * totals for a withheld day or for anybody else, without saying which.
 *
 * @param row - The stored answer of the day.
 * @param peopleDigest - The digest of the people the request names.
 * @returns The `tool-call-totals` document.
 */
export function toolCallTotalsDocumentOf(
  row: IToolCallTotalsRow,
  peopleDigest: string,
): z.input<typeof toolCallTotalsDocumentSchema> {
  const { successful, failed, blocked } = row;
  const isAnswered =
    row.peopleDigest === peopleDigest && successful !== null && failed !== null && blocked !== null;
  return {
    data: {
      type: "tool-call-totals",
      id: row.id,
      attributes: { date: row.day, totals: isAnswered ? { successful, failed, blocked } : null },
    },
  };
}
