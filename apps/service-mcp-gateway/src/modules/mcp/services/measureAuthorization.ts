import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError, ITelemetry } from "@fundusstack/server-sdk/http";
import type { IHistogram } from "../../../interfaces/IHistogram.ts";

/** The histogram of each meter, created once: instruments are registered per meter, not per request. */
const histograms = new WeakMap<ITelemetry["meter"], IHistogram>();

/**
 * Runs one request to the platform's authorisation API on the call path
 * and records its duration in `fundus.mcp-gateway.authz.duration` (seconds), by
 * `mcp.method.name` and, when it fails, `error.type`: the error's code. Every such request of an MCP request goes through
 * here, the admission check and the question why a caller is not
 * admitted included, so one record is one request, the count per method
 * is the number of requests the call path sent, and the histogram is
 * the authorisation's share of the added latency the benchmark measures.
 *
 * @param telemetry - The telemetry whose meter holds the histogram.
 * @param method - The MCP method the request belongs to.
 * @param work - The request to the authorisation API.
 * @returns The result of `work`, unchanged.
 */
export async function measureAuthorization<TValue>(
  telemetry: ITelemetry,
  method: string,
  work: () => Promise<IResult<TValue, IRequestError>>,
): Promise<IResult<TValue, IRequestError>> {
  let histogram = histograms.get(telemetry.meter);
  if (histogram === undefined) {
    histogram = telemetry.meter.createHistogram("fundus.mcp-gateway.authz.duration", {
      description: "Duration of the call path's requests to the platform's authorisation API.",
      unit: "s",
      // Fine enough around the 20 ms p95 budget of the call path.
      advice: {
        explicitBucketBoundaries: [
          0.001, 0.0025, 0.005, 0.01, 0.015, 0.02, 0.03, 0.05, 0.1, 0.25, 0.5, 1, 2.5,
        ],
      },
    });
    histograms.set(telemetry.meter, histogram);
  }
  const attributes = { "mcp.method.name": method };
  const started = performance.now();
  const result = await work();
  histogram.record(
    (performance.now() - started) / 1000,
    result.isOk ? attributes : { ...attributes, "error.type": result.error.code },
  );
  return result;
}
