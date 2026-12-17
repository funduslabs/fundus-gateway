import type { IResult } from "@fundusstack/core";
import type { ReadinessCheck, RequestError } from "@fundusstack/server";
import { rethrownValueOf } from "../results/rethrownValueOf.ts";

/**
 * The `ReadinessCheck` of `@fundusstack/server` of a check that returns a
 * result. The stack's check rejects on a failure and shows the message of
 * what it rejects with, so a failed result is thrown: what a library threw
 * as it was, any other failure with its detail as the message.
 * @param name - The name in the health document, e.g. `postgres:connection`.
 * @param check - The check.
 * @returns The readiness check.
 */
export function readinessCheckOf(
  name: string,
  check: () => Promise<IResult<void, RequestError>>,
): ReadinessCheck {
  return { name, check: async () => rethrownValueOf(await check()) };
}
