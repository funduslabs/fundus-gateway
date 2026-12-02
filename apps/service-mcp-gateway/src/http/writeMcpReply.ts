import type { OperationResult } from "@funduslabs/server";
import type { McpReply } from "../modules/mcp/index.ts";

/**
 * Writes the endpoint's answer the way Streamable HTTP defines it: `202`
 * without a body for an accepted notification; the JSON-RPC response as
 * `application/json`, or as a `text/event-stream` whose one event carries
 * it when the client prefers streams.
 */
export function writeMcpReply(reply: McpReply, format: "json" | "stream"): OperationResult | Response {
  if (reply.kind === "accepted") return { status: 202 };
  if (format === "json") return { status: 200, document: reply.response };
  return new Response(`data: ${JSON.stringify(reply.response)}\n\n`, {
    status: 200,
    headers: { "content-type": "text/event-stream", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
