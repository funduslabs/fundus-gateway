import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { settings } from "./settings.ts";

const run = promisify(execFile);

/** The MCP version the gateway speaks. */
const PROTOCOL_VERSION = "2026-07-28";

/** One load at a fixed rate and what the load generator saw. */
export interface LoadResult {
  /** Calls per second offered and achieved. */
  readonly offered: number;
  readonly achieved: number;
  /** Latency in milliseconds, corrected for coordinated omission. */
  readonly latencyMs: {
    readonly p50: number;
    readonly p95: number;
    readonly p99: number;
    readonly max: number;
  };
  /** Answers by HTTP status. */
  readonly statuses: Readonly<Record<string, number>>;
  /** Calls the load generator gave up at the end of the window, and other errors by kind. */
  readonly aborted: number;
  readonly errors: Readonly<Record<string, number>>;
}

/** What oha writes with `--output-format json`, the parts the benchmark reads. */
interface OhaOutput {
  readonly summary: { readonly requestsPerSec: number };
  readonly latencyPercentiles: Readonly<Record<string, number | null>>;
  readonly metrics?: { readonly latency_ms?: { readonly max?: number } };
  readonly statusCodeDistribution: Readonly<Record<string, number>>;
  readonly errorDistribution: Readonly<Record<string, number>>;
}

/** The body and headers of one MCP request, as a client of MCP 2026-07-28 sends it. */
export function mcpRequestOf(
  method: "tools/list" | "tools/call",
  accessToken?: string,
): {
  readonly headers: readonly string[];
  readonly body: string;
} {
  const params = method === "tools/call" ? { name: "jira__search", arguments: { query: "benchmark" } } : {};
  return {
    headers: [
      "accept: application/json, text/event-stream",
      "content-type: application/json",
      `mcp-protocol-version: ${PROTOCOL_VERSION}`,
      `mcp-method: ${method}`,
      ...(method === "tools/call" ? [`mcp-name: ${params.name}`] : []),
      ...(accessToken === undefined ? [] : [`authorization: Bearer ${accessToken}`]),
    ],
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": { name: "fundus-benchmark", version: "1.0.0" },
        },
      },
    }),
  };
}

/**
 * Sends POST requests to `url` at `rate` per second for `seconds` with oha
 * (latency corrected, so a slow answer does not hide the calls queued
 * behind it). `*.localhost` is sent to 127.0.0.1, as browsers resolve it.
 */
export async function loadTest(input: {
  readonly url: string;
  readonly rate: number;
  readonly seconds: number;
  readonly headers: readonly string[];
  readonly body: string;
}): Promise<LoadResult> {
  const url = new URL(input.url);
  const port = url.port === "" ? "80" : url.port;
  // oha's error names its arguments, the access token among them: only its own output is passed on.
  const { stdout } = await run(
    "oha",
    [
      "-z",
      `${input.seconds}s`,
      "-q",
      String(input.rate),
      "--latency-correction",
      "-c",
      String(settings.connections),
      "--no-tui",
      "--output-format",
      "json",
      "-m",
      "POST",
      ...input.headers.flatMap((header) => ["-H", header]),
      "-d",
      input.body,
      ...(url.hostname.endsWith(".localhost")
        ? ["--connect-to", `${url.hostname}:${port}:127.0.0.1:${port}`]
        : []),
      input.url,
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  ).catch((error: { stderr?: string }) => {
    throw new Error(`oha failed: ${error.stderr?.slice(0, 2000) ?? "no output"}`);
  });
  const output = JSON.parse(stdout) as OhaOutput;
  const ms = (key: string): number => (output.latencyPercentiles[key] ?? Number.NaN) * 1000;
  const { "aborted due to deadline": aborted = 0, ...errors } = output.errorDistribution;
  return {
    offered: input.rate,
    achieved: output.summary.requestsPerSec,
    latencyMs: {
      p50: ms("p50"),
      p95: ms("p95"),
      p99: ms("p99"),
      max: output.metrics?.latency_ms?.max ?? Number.NaN,
    },
    statuses: output.statusCodeDistribution,
    aborted,
    errors,
  };
}
