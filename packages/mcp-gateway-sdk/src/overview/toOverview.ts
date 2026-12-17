import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";

/** A value as an object's members; `undefined` for anything but a non-null object. */
function membersOf(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Whether a value is a count. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/**
 * The attributes of an overview document of `type` and the tenant's id
 * whose `counts` are counts, whose `lists` are lists of objects with a
 * count of `calls`, and whose `parts` are objects or `null`; anything
 * else is a malformed answer of `operation`.
 */
export function toOverview<TOverview>(
  body: unknown,
  input: {
    readonly operation: string;
    readonly type: string;
    readonly counts?: readonly string[];
    readonly lists?: readonly string[];
    readonly parts?: readonly string[];
  },
): IResult<TOverview, ApiError> {
  const data = membersOf(membersOf(body)?.["data"]);
  const attributes = membersOf(data?.["attributes"]);
  if (
    data?.["type"] !== input.type ||
    typeof data["id"] !== "string" ||
    attributes === undefined ||
    (input.counts ?? []).some((member) => !isCount(attributes[member])) ||
    (input.lists ?? []).some((member) => {
      const list = attributes[member];
      return !Array.isArray(list) || list.some((entry) => !isCount(membersOf(entry)?.["calls"]));
    }) ||
    (input.parts ?? []).some(
      (member) => attributes[member] !== null && membersOf(attributes[member]) === undefined,
    )
  ) {
    return err(jsonApi.malformedAnswer(input.operation));
  }
  return ok(attributes as TOverview);
}
