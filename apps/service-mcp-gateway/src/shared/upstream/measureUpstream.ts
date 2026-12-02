import { isFundusError } from "@funduslabs/core";
import type { Telemetry } from "@funduslabs/server";

type Histogram = ReturnType<Telemetry["meter"]["createHistogram"]>;

/** The histogram of each meter, created once: instruments are registered per meter, not per request. */
const histograms = new WeakMap<Telemetry["meter"], Histogram>();

/**
 * Runs one operation against an upstream server and records its duration
 * in `mcp.client.operation.duration` (seconds, the OpenTelemetry semantic
 * convention for MCP clients), by `mcp.method.name`, the server
 * (`mcp_gateway.server.id`) and, when it fails, `error.type`: the
 * `FundusError` code of the upstream client, or `_OTHER`. Per upstream, so
 * an operator sees which target system is slow or failing (ADR 0016).
 */
export async function measureUpstream<TResult>(
  telemetry: Telemetry,
  input: { readonly serverId: string; readonly method: string },
  work: () => Promise<TResult>,
): Promise<TResult> {
  let histogram = histograms.get(telemetry.meter);
  if (histogram === undefined) {
    histogram = telemetry.meter.createHistogram("mcp.client.operation.duration", {
      description: "Duration of the gateway's requests to upstream MCP servers.",
      unit: "s",
    });
    histograms.set(telemetry.meter, histogram);
  }
  const attributes = { "mcp.method.name": input.method, "mcp_gateway.server.id": input.serverId };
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
