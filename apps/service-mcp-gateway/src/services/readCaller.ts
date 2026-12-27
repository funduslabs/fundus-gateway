import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { type IRequestError } from "@fundusstack/server-sdk/http";
import type { H3Event } from "nitro";
import type { ICaller } from "../interfaces/ICaller.ts";
import { CALLER_KEY } from "../constants/CALLER_KEY.ts";
import { isCaller } from "./isCaller.ts";

/**
 * The caller of an authenticated operation.
 * @param event - The event of the request.
 * @returns The caller, which `authenticatedOperation(...)` verified, or a
 *   `500` when it did not run for the request.
 */
export function readCaller(event: H3Event): IResult<ICaller, IRequestError> {
  const caller = event.context[CALLER_KEY];
  if (isCaller(caller)) return ok(caller);
  return err({
    code: "internal",
    detail: "The request could not be completed.",
    cause: new Error("authenticatedOperation(...) did not run for this request."),
  });
}
