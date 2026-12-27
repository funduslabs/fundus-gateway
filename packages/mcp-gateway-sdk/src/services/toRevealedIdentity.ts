import type { IApiError } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { isRecord } from "./isRecord.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IRevealedIdentity } from "../interfaces/IRevealedIdentity.ts";

/** Whether a value is a string or `null`. */
function isOptionalText(value: unknown): boolean {
  return value === null || typeof value === "string";
}

/** Whether a value names the client of one cited record. */
function isClient(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.auditRecordId === "string" &&
    isOptionalText(value.client) &&
    isOptionalText(value.clientId) &&
    isOptionalText(value.clientName)
  );
}

/** Whether a value is the identity of a reveal: the user and the client of every cited record. */
function isRevealedIdentity(identity: unknown): identity is IRevealedIdentity {
  return (
    isRecord(identity) &&
    typeof identity.userId === "string" &&
    isOptionalText(identity.displayName) &&
    Array.isArray(identity.clients) &&
    identity.clients.every(isClient)
  );
}

/**
 * The identity in `meta.identity` of a reveal's answer; anything else is a malformed answer of `operation`.
 *
 * @param meta - The `meta` of the answer as the gateway sent it.
 * @param operation - The operation that read it, for the error.
 * @returns The revealed identity, or `internal` (`502`) for a malformed answer.
 */
export function toRevealedIdentity(meta: unknown, operation: string): IResult<IRevealedIdentity, IApiError> {
  const identity = isRecord(meta) ? meta.identity : undefined;
  if (!isRevealedIdentity(identity)) return err(jsonApi.malformedAnswer(operation));
  return ok(identity);
}
