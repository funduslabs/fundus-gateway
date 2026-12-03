import { jsonApi } from "../http/jsonApi.ts";

/** A value as an object's members; `undefined` for anything but a non-null object. */
function membersOf(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/**
 * The attributes of an overview document of `type` that hold every member
 * of `members` (a list where `lists` names it); anything else is a
 * malformed answer of `operation`.
 */
export function toOverview<TOverview>(
  body: unknown,
  input: {
    readonly operation: string;
    readonly type: string;
    readonly members: readonly string[];
    readonly lists?: readonly string[];
  },
): TOverview {
  const data = membersOf(membersOf(body)?.["data"]);
  const attributes = membersOf(data?.["attributes"]);
  if (
    data?.["type"] !== input.type ||
    attributes === undefined ||
    input.members.some((member) => !(member in attributes)) ||
    (input.lists ?? []).some((member) => !Array.isArray(attributes[member]))
  ) {
    throw jsonApi.malformedAnswer(input.operation);
  }
  return attributes as TOverview;
}
