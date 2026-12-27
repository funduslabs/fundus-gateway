import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * The value of a result, for a callback of a stack interface that reports
 * its failure by rejecting: `DataKeyStore`, the outbox dispatcher's
 * `execute` and `onZedToken`, `ReadinessCheck`, `SecretProvider` and the
 * OAuth state callback of `@fundusstack/server-sdk/secrets`. What a library threw, the
 * cause of a `500` `internal`, is thrown as it was; any other failure as an
 * `Error` with its code, which the stack packages read like their own.
 * @param result - The result.
 * @returns Its value.
 */
export function rejectedValueOf<TValue>(result: IResult<TValue, IRequestError>): TValue {
  if (result.isOk) return result.value;
  const { code, detail, cause } = result.error;
  if (code === "internal" && cause instanceof Error) throw cause;
  throw Object.assign(new Error(detail, { cause }), { code });
}
