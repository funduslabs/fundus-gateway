import type { IResult } from "@fundusstack/core";
import type { IReadinessCheck, IRequestError } from "@fundusstack/server";
import { rejectedValueOf } from "./rejectedValueOf.ts";

/**
 * The `IReadinessCheck` of `@fundusstack/server` of a check that returns a
 * result. The stack's check rejects on a failure and shows the message of
 * what it rejects with, so a failed result is thrown: what a library threw
 * as it was, any other failure with its detail as the message.
 * @param name - The name in the health document, e.g. `postgres:connection`.
 * @param check - The check.
 * @returns The readiness check.
 */
export function readinessCheckOf(
  name: string,
  check: () => Promise<IResult<void, IRequestError>>,
): IReadinessCheck {
  return { name, check: async () => rejectedValueOf(await check()) };
}
