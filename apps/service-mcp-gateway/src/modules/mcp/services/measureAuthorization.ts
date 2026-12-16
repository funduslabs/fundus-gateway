import { isFundusError } from "@fundusstack/core";
import type { Telemetry } from "@fundusstack/server";

type Histogram = ReturnType<Telemetry["meter"]["createHistogram"]>;

/** The histogram of each meter, created once: instruments are registered per meter, not per request. */
const histograms = new WeakMap<Telemetry["meter"], Histogram>();

/**
 * Runs one request to the platform's authorisation API on the call path
 * and records its duration in `fundus.mcp-gateway.authz.duration` (seconds), by
 * `mcp.method.name` and, when it fails, `error.type`: the `FundusError`
 * code, or `_OTHER`. Every such request of an MCP request goes through
 * here, the admission check and the question why a caller is not
 * admitted included, so one record is one request, the count per method
 * is the number of requests the call path sent, and the histogram is
 * the authorisation's share of the added latency the benchmark measures.
 */
export async function measureAuthorization<TResult>(
  telemetry: Telemetry,
  method: string,
  work: () => Promise<TResult>,
): Promise<TResult> {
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
  try {
    const result = await work();
    histogram.record((performance.now() - started) / 1000, attributes);
    return result;
  } catch (error) {
    histogram.record((performance.now() - started) / 1000, {
      ...attributes,
      "error.type": isFundusError(error) ? error.code : "_OTHER",
    });
    throw error;
  }
}
