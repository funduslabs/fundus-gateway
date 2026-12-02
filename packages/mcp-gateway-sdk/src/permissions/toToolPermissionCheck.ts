import { jsonApi } from "../http/jsonApi.ts";
import type { ToolPermissionCheck } from "../interfaces/ToolPermissionCheck.ts";

/** The operation `toToolPermissionCheck` reads, for errors. */
const operation = "GET /v1/tools/{id}/permission-check";

/** The answers of a check every caller decides on. */
const ANSWERS = ["allowed", "call", "granted", "available", "admitted"] as const;

/** The check of a `tool-permission-checks` resource object; one without every answer is malformed. */
export function toToolPermissionCheck(value: unknown, toolId: string): ToolPermissionCheck {
  const check = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "tool-permission-checks",
  });
  const subject = check.subject as Record<string, unknown> | null | undefined;
  if (
    ANSWERS.some((answer) => typeof check[answer] !== "boolean") ||
    typeof subject !== "object" ||
    subject === null ||
    (subject.type !== "user" && subject.type !== "service_account") ||
    typeof subject.id !== "string"
  ) {
    throw jsonApi.malformedAnswer(operation);
  }
  const { relationships: _relationships, id: _id, ...flat } = check;
  return { ...flat, toolId } as unknown as ToolPermissionCheck;
}
