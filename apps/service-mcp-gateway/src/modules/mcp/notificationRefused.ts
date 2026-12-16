import { type FundusError, isErrorCode } from "@fundusstack/core";
import type { JsonRpcErrorObject } from "./interfaces/JsonRpcErrorObject.ts";
import { mcpError } from "./mcpError.ts";

/** `403`: a notification of a caller `gateway#admitted` refuses, with the refusal's code and message. */
export function notificationRefused(refusal: JsonRpcErrorObject): FundusError {
  const { reason, ...data } = refusal.data ?? {};
  return mcpError({
    status: 403,
    code: refusal.code,
    reason: isErrorCode(reason) ? reason : "forbidden",
    message: refusal.message,
    data,
  });
}
