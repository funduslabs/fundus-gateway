import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { readRequestFields, type IRequestError } from "@fundusstack/server-sdk/http";
import type { H3Event } from "nitro";
import { readApplicationContext } from "./readApplicationContext.ts";
import { readCaller } from "./readCaller.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";

/**
 * The request context of an authenticated operation, which handlers,
 * services and repositories take as their first argument: the application
 * context, the request fields (trace context, a logger that names the trace
 * and the caller, client address) and the caller the product authentication verified. Fails when
 * `authenticatedOperation(...)` did not run before.
 *
 * @param event - The request.
 * @returns The request context, or the error of missing request fields or a missing caller.
 */
export function readRequestContext(event: H3Event): IResult<IRequestContext, IRequestError> {
  const fields = readRequestFields(event);
  if (!fields.isOk) return fields;
  const caller = readCaller(event);
  if (!caller.isOk) return caller;
  return ok({ ...readApplicationContext(event), ...fields.value, caller: caller.value });
}
