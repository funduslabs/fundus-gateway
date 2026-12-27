import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The one row a statement with `returning` wrote, or `500` `internal` when it
 * wrote none, which a caller that just locked or inserted the row does not
 * expect: the cause names what was missing.
 * @param rows - The rows the statement returned.
 * @param missing - What was not written, e.g. "The grant was not inserted."
 * @returns The first row.
 */
export function rowOf<TRow>(rows: readonly TRow[], missing: string): IResult<TRow, IRequestError> {
  const [row] = rows;
  if (row !== undefined) return ok(row);
  return err({ code: "internal", detail: "The request could not be completed.", cause: new Error(missing) });
}
