import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { RevealedIdentity } from "../interfaces/RevealedIdentity.ts";

/** Whether a value is a JSON object (not an array, not `null`). */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether a value is a string or `null`. */
function isOptionalText(value: unknown): boolean {
  return value === null || typeof value === "string";
}

/** Whether a value names the client of one cited record. */
function isClient(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.auditRecordId === "string" &&
    isOptionalText(value.client) &&
    isOptionalText(value.clientId) &&
    isOptionalText(value.clientName)
  );
}

/** The identity in `meta.identity` of a reveal's answer; anything else is a malformed answer of `operation`. */
export function toRevealedIdentity(meta: unknown, operation: string): IResult<RevealedIdentity, ApiError> {
  const identity = isObject(meta) ? meta.identity : undefined;
  if (
    !isObject(identity) ||
    typeof identity.userId !== "string" ||
    !isOptionalText(identity.displayName) ||
    !Array.isArray(identity.clients) ||
    !identity.clients.every(isClient)
  ) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok(identity as unknown as RevealedIdentity);
}
