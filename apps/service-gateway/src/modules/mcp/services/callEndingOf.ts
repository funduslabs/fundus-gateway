import { UPSTREAM_ERROR_CODES } from "../../../constants/UPSTREAM_ERROR_CODES.ts";
import type { ICallEnding } from "../../../interfaces/ICallEnding.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";

/**
 * How a call that was not refused ended, for its audit record: a result `succeeded`, or `failed` with `isUpstreamError`
 * when the tool marked it `isError`; an error `timed_out` when the upstream
 * server did not answer in time, else `failed`, with its code, and
 * `isUpstreamError` when it is the upstream server's own JSON-RPC error.
 *
 * @param outcome - The result or error the call was answered with.
 * @param upstreamDurationMs - How long the upstream server took, in milliseconds; undefined when it was not asked.
 * @returns The call's ending, with the upstream duration when given.
 */
export function callEndingOf(outcome: IMcpOutcome, upstreamDurationMs?: number): ICallEnding {
  const timing = upstreamDurationMs === undefined ? {} : { upstreamDurationMs };
  if ("result" in outcome) {
    return outcome.result["isError"] === true
      ? { outcome: "failed", isUpstreamError: true, ...timing }
      : { outcome: "succeeded", ...timing };
  }
  const reason = outcome.error.data?.["reason"];
  return {
    outcome: reason === UPSTREAM_ERROR_CODES.timedOut ? "timed_out" : "failed",
    errorCode: outcome.error.code,
    isUpstreamError: reason === "upstream_error",
    ...timing,
  };
}
