import { ERROR_CODES, isErrorCode } from "@fundusstack/core";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";
import type { McpError } from "../../../interfaces/McpError.ts";
import { mcpError } from "../../../errors/mcpError.ts";

/**
 * `403`: a notification of a caller `gateway#admitted` refuses, with the
 * refusal's code, message and reason. The error's code is the reason when
 * it is a `403` code (`permission_missing`), else `forbidden`; a reason that
 * is a code of another status stays in `data.reason`.
 */
export function notificationRefused(refusal: JsonRpcErrorObject): McpError {
  const { reason, ...data } = refusal.data ?? {};
  const forbidding = isErrorCode(reason) && ERROR_CODES[reason].status === 403;
  return mcpError({
    code: refusal.code,
    reason: forbidding ? reason : "forbidden",
    message: refusal.message,
    data: isErrorCode(reason) && !forbidding ? { ...data, reason } : data,
  });
}
