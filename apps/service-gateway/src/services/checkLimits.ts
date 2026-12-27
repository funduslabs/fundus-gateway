import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamLimits } from "../interfaces/IUpstreamLimits.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/** The longest delay a Node.js timer holds. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * The limits, or `internal` for limits that are not positive or that a timer cannot hold.
 *
 * @param limits - The timeout and the response size limit.
 * @returns The limits, or `internal`.
 */
export function checkLimits(limits: IUpstreamLimits): IResult<IUpstreamLimits, IUpstreamError> {
  if (!(Number.isInteger(limits.timeoutMs) && limits.timeoutMs > 0 && limits.timeoutMs <= MAX_TIMER_MS)) {
    return err(
      upstreamError({
        code: "internal",
        detail: `timeoutMs must be an integer between 1 and ${MAX_TIMER_MS}.`,
      }),
    );
  }
  if (!(Number.isInteger(limits.maxResponseBytes) && limits.maxResponseBytes > 0)) {
    return err(upstreamError({ code: "internal", detail: "maxResponseBytes must be a positive integer." }));
  }
  return ok(limits);
}
