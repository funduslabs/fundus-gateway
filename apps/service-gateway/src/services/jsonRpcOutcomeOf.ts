import { attemptSync } from "@fundusstack/platform-sdk/core";
import type { z } from "zod";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import { jsonRpcResponseSchema } from "../schemas/jsonRpcResponseSchema.ts";
import { isJsonObject } from "./isJsonObject.ts";

/**
 * The JSON-RPC response in a text: JSON, no request, exactly one of `result` and `error`.
 *
 * @param text - The text of a JSON body or an event.
 * @returns The response, or `undefined` for a text that holds none.
 */
function jsonRpcResponseOf(text: string): z.output<typeof jsonRpcResponseSchema> | undefined {
  const read = attemptSync((): unknown => JSON.parse(text));
  if (!read.isOk) return undefined;
  const parsed = read.value;
  if (!isJsonObject(parsed) || "method" in parsed || "result" in parsed === "error" in parsed)
    return undefined;
  const response = jsonRpcResponseSchema.safeParse(parsed);
  return response.success ? response.data : undefined;
}

/**
 * The outcome in a JSON-RPC response to `id`, else `undefined`: exactly
 * one of `result` and `error`; an error with id `null` only with `isNullIdAllowed`.
 *
 * @param text - The text of a JSON body or an event.
 * @param id - The id of the request.
 * @param isNullIdAllowed - Whether an error with id `null` answers the request.
 * @returns The outcome, or `undefined` for a text that does not answer the request.
 */
export function jsonRpcOutcomeOf(
  text: string,
  id: string,
  isNullIdAllowed: boolean,
): IUpstreamOutcome | undefined {
  const response = jsonRpcResponseOf(text);
  if (response === undefined) return undefined;
  if ("result" in response) return response.id === id ? { result: response.result } : undefined;
  return response.id === id || (isNullIdAllowed && response.id === null)
    ? { error: response.error }
    : undefined;
}
