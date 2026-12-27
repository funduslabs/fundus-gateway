import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "@fundusstack/mcp-gateway-upstream";
import type { ITelemetry } from "@fundusstack/server-sdk/http";
import type { IHistogram } from "../interfaces/IHistogram.ts";

/** The histogram of each meter, created once: instruments are registered per meter, not per request. */
const histograms = new WeakMap<ITelemetry["meter"], IHistogram>();

/**
 * Runs one operation against an upstream server and records its duration
 * in `fundus.mcp-gateway.upstream.duration` (seconds), by `mcp.method.name`
 * and, when it fails, `error.type`: the upstream error code of the upstream
 * client, or `_OTHER` for a request it could not build. An operation is what the gateway asked for, every
 * page of a list included, so the name is the gateway's and not
 * `mcp.client.operation.duration`, which times one request. No attribute
 * names the server: ids grow without bound; the trace of a request and the
 * audit log name it.
 * @param telemetry - The service's telemetry.
 * @param input - The MCP method of the operation.
 * @param work - The operation.
 * @returns The result of the operation.
 */
export async function measureUpstream<TValue>(
  telemetry: ITelemetry,
  input: { readonly method: string },
  work: () => Promise<IResult<TValue, IUpstreamError>>,
): Promise<IResult<TValue, IUpstreamError>> {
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
  const result = await work();
  histogram.record(
    (performance.now() - started) / 1000,
    result.isOk
      ? attributes
      : { ...attributes, "error.type": result.error.code === "internal" ? "_OTHER" : result.error.code },
  );
  return result;
}
