import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * Refuses a filter value the operation does not declare (`invalid_request`
 * at the query parameter), as the earlier export of `@fundusstack/server-sdk/http`.
 * @param parameter - The query parameter, such as `filter[status]`.
 * @param values - Its values.
 * @param allowed - The values it accepts.
 * @returns Nothing, or the error of the first undeclared value.
 */
export function rejectUndeclared(
  parameter: string,
  values: readonly string[],
  allowed: readonly string[],
): IResult<void, IRequestError> {
  const undeclared = values.find((value) => !allowed.includes(value));
  if (undeclared === undefined) return ok(undefined);
  return err({
    code: "invalid_request",
    detail: `${parameter} does not support "${undeclared}".`,
    source: { parameter },
  });
}
