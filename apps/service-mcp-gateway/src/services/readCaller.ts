import { err, type IResult, ok } from "@fundusstack/core";
import { type RequestError } from "@fundusstack/server";
import type { H3Event } from "nitro";
import type { Caller } from "../interfaces/Caller.ts";
import { callerKey } from "../constants/callerKey.ts";

/**
 * The caller of an authenticated operation.
 * @param event - The event of the request.
 * @returns The caller, which `authenticatedOperation(...)` verified, or a
 *   `500` when it did not run for the request.
 */
export function readCaller(event: H3Event): IResult<Caller, RequestError> {
  const caller = event.context[callerKey] as Caller | undefined;
  if (caller !== undefined) return ok(caller);
  return err({
    code: "internal",
    detail: "The request could not be completed.",
    cause: new Error("authenticatedOperation(...) did not run for this request."),
  });
}
