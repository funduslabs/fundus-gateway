import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IToOverviewArgs } from "../interfaces/IToOverviewArgs.ts";

/** Whether a value is a count. */
function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

/** Whether a value is a list of objects, each with a count of `calls`. */
function isCountedList(value: unknown): boolean {
  return Array.isArray(value) && value.every((entry) => isRecord(entry) && isCount(entry["calls"]));
}

/**
 * Whether the attributes of an overview document are the overview that
 * `args` describes: its counts are counts, its lists lists of objects with
 * a count of `calls`, its parts objects or `null`, and its flags booleans.
 */
function isOverview<TOverview>(
  attributes: Readonly<Record<string, unknown>>,
  args: IToOverviewArgs<TOverview>,
): attributes is Readonly<Record<string, unknown>> & TOverview {
  return (
    (args.counts ?? []).every((member) => isCount(attributes[member])) &&
    (args.lists ?? []).every((member) => isCountedList(attributes[member])) &&
    (args.parts ?? []).every((member) => attributes[member] === null || isRecord(attributes[member])) &&
    (args.flags ?? []).every((member) => typeof attributes[member] === "boolean")
  );
}

/**
 * The attributes of an overview document of `type` and the tenant's id
 * whose `counts` are counts, whose `lists` are lists of objects with a
 * count of `calls`, whose `parts` are objects or `null`, and whose `flags` are booleans; anything
 * else is a malformed answer of `operation`.
 *
 * @param body - The document as the gateway answered it.
 * @param args - The operation, the type of the document and the attributes to check.
 * @returns The overview, or `internal` (`502`) for a malformed answer.
 */
export function toOverview<TOverview>(
  body: unknown,
  args: IToOverviewArgs<TOverview>,
): IResult<TOverview, IApiError> {
  const data = isRecord(body) ? body["data"] : undefined;
  const attributes = isRecord(data) ? data["attributes"] : undefined;
  if (
    !isRecord(data) ||
    data["type"] !== args.type ||
    typeof data["id"] !== "string" ||
    !isRecord(attributes) ||
    !isOverview(attributes, args)
  ) {
    return err(jsonApi.malformedAnswer(args.operation));
  }
  return ok(attributes);
}
