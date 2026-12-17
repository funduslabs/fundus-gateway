import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { ToolPermissionCheck } from "../interfaces/ToolPermissionCheck.ts";

/** The operation `toToolPermissionCheck` reads, for errors. */
const operation = "GET /v1/tools/{id}/permission-check";

/** The answers of a check every caller decides on. */
const ANSWERS = ["allowed", "call", "granted", "available", "admitted"] as const;

/** The check of a `tool-permission-checks` resource object; one without every answer is malformed. */
export function toToolPermissionCheck(
  value: unknown,
  toolId: string,
): IResult<ToolPermissionCheck, ApiError> {
  const checkResource = jsonApi.toResource<Record<string, unknown>>(value, {
    operation,
    type: "tool-permission-checks",
  });
  if (!checkResource.isOk) return checkResource;
  const check = checkResource.value;
  const subject = check.subject as Record<string, unknown> | null | undefined;
  if (
    ANSWERS.some((answer) => typeof check[answer] !== "boolean") ||
    typeof subject !== "object" ||
    subject === null ||
    (subject.type !== "user" && subject.type !== "service_account") ||
    typeof subject.id !== "string"
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  const { relationships: _relationships, id: _id, ...flat } = check;
  return ok({ ...flat, toolId } as unknown as ToolPermissionCheck);
}
