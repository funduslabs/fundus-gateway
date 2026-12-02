import { upstreamErrorCodes } from "@funduslabs/mcp-gateway-upstream";
import type { CallEnding } from "../../audit/index.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";

/**
 * How a call that was not refused ended, for its audit record (ADR 0002
 * §8.4, ADR 0003 §1): a result `succeeded`, or `failed` with `upstreamError`
 * when the tool marked it `isError`; an error `timed_out` when the upstream
 * server did not answer in time, else `failed`, with its code, and
 * `upstreamError` when it is the upstream server's own JSON-RPC error.
 */
export function callEndingOf(outcome: McpOutcome, upstreamDurationMs?: number): CallEnding {
  const timing = upstreamDurationMs === undefined ? {} : { upstreamDurationMs };
  if ("result" in outcome) {
    return outcome.result["isError"] === true
      ? { outcome: "failed", upstreamError: true, ...timing }
      : { outcome: "succeeded", ...timing };
  }
  const reason = outcome.error.data?.["reason"];
  return {
    outcome: reason === upstreamErrorCodes.timedOut ? "timed_out" : "failed",
    errorCode: outcome.error.code,
    upstreamError: reason === "upstream_error",
    ...timing,
  };
}
