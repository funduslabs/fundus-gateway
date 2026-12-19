import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { IToolPermissionCheck } from "../interfaces/IToolPermissionCheck.ts";

/** The operation `toToolPermissionCheck` reads, for errors. */
const OPERATION = "GET /v1/tools/{id}/permission-check";

/** The answers of a check every caller decides on. */
const ANSWERS = ["isAllowed", "canCall", "isGranted", "isAvailable", "isAdmitted"] as const;

/** Whether the attributes of a check hold every answer and the subject asked about. */
function isCheck(
  check: IResourceAttributes,
): check is IResourceAttributes & Omit<IToolPermissionCheck, "toolId"> {
  const subject = check.subject;
  return (
    ANSWERS.every((answer) => typeof check[answer] === "boolean") &&
    isRecord(subject) &&
    (subject["type"] === "user" || subject["type"] === "service_account") &&
    typeof subject["id"] === "string"
  );
}

/**
 * The check of a `tool-permission-checks` resource object; one without every answer is malformed.
 *
 * @param value - The resource object as the gateway answered it.
 * @param toolId - The tool asked about, which the answer carries only in its URL.
 * @returns The check, or `internal` (`502`) for a malformed answer.
 */
export function toToolPermissionCheck(
  value: unknown,
  toolId: string,
): IResult<IToolPermissionCheck, ApiError> {
  const checkResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation: OPERATION,
    type: "tool-permission-checks",
  });
  if (!checkResource.isOk) return checkResource;
  const check = checkResource.value;
  if (!isCheck(check)) return err(jsonApi.malformedAnswer(OPERATION));
  const { relationships: _relationships, id: _id, ...flat } = check;
  return ok({ ...flat, toolId });
}
