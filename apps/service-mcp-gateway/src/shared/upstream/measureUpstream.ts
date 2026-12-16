import { isFundusError } from "@fundusstack/core";
import type { Telemetry } from "@fundusstack/server";

type Histogram = ReturnType<Telemetry["meter"]["createHistogram"]>;

/** The histogram of each meter, created once: instruments are registered per meter, not per request. */
const histograms = new WeakMap<Telemetry["meter"], Histogram>();

/**
 * Runs one operation against an upstream server and records its duration
 * in `fundus.mcp-gateway.upstream.duration` (seconds), by `mcp.method.name`
 * and, when it fails, `error.type`: the `FundusError` code of the upstream
 * client, or `_OTHER`. An operation is what the gateway asked for, every
 * page of a list included, so the name is the gateway's and not
 * `mcp.client.operation.duration`, which times one request. No attribute
 * names the server: ids grow without bound; the trace of a request and the
 * audit log name it.
 */
export async function measureUpstream<TResult>(
  telemetry: Telemetry,
  input: { readonly method: string },
  work: () => Promise<TResult>,
): Promise<TResult> {
  let histogram = histograms.get(telemetry.meter);
  if (histogram === undefined) {
    histogram = telemetry.meter.createHistogram("fundus.mcp-gateway.upstream.duration", {
      description: "Duration of the gateway's operations against upstream MCP servers, every page included.",
      unit: "s",
    });
    histograms.set(telemetry.meter, histogram);
  }
  const attributes = { "mcp.method.name": input.method };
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
