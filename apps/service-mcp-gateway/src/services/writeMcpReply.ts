import { attempt, attemptSync, type ILogger } from "@fundusstack/platform-sdk/core";
import type { IOperationResult } from "@fundusstack/server-sdk/http";
import { jsonRpcErrorOf } from "./jsonRpcErrorOf.ts";
import type { IMcpReply } from "../interfaces/IMcpReply.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/** Headers of an event stream: never stored, never buffered by a proxy on the way. */
const STREAM_HEADERS = {
  "content-type": "text/event-stream",
  "cache-control": "no-store",
  "x-accel-buffering": "no",
};

/**
 * Writes the endpoint's answer the way Streamable HTTP defines it: `202`
 * without a body for an accepted notification; the JSON-RPC response as
 * `application/json`, or as a `text/event-stream` whose one event carries
 * it when the client prefers streams. A request forwarded upstream is
 * always an event stream: it opens at once with a comment, so
 * the platform proxy sees the response begin before its header timeout,
 * carries a comment every `heartbeatMs` so it never looks idle, then the
 * notifications of the request (progress) and last its response. When
 * the client goes away (`signal`, or the stream is cancelled), the
 * request's work is aborted and nothing more is written.
 *
 * @param reply - The endpoint's reply: an accepted notification, a response, or a forwarded request to stream.
 * @param format - Whether the client prefers `json` or a `stream`.
 * @param options - The signal of the client, the heartbeat interval in ms and the logger of a failed stream.
 * @returns The operation result of a JSON answer, or the response of an event stream.
 */
export function writeMcpReply(
  reply: IMcpReply,
  format: "json" | "stream",
  options: { readonly signal: AbortSignal; readonly heartbeatMs: number; readonly logger: ILogger },
): IOperationResult | Response {
  if (reply.kind === "accepted") return { status: 202 };
  if (reply.kind === "stream") return streamOf(reply, options);
  if (format === "json") return { status: 200, document: reply.response };
  return new Response(eventOf(reply.response), { status: 200, headers: STREAM_HEADERS });
}

/**
 * Runs the forwarded request and serialises its response here, so an
 * answer that cannot be written (too deeply nested) still ends the stream
 * with the JSON-RPC error of a server error, which is logged.
 *
 * @param reply - The forwarded request.
 * @param input - The signal of the stream, the writer of a notification's event and the logger.
 * @returns The last event of the stream.
 */
async function lastEventOf(
  reply: Extract<IMcpReply, { readonly kind: "stream" }>,
  input: { readonly signal: AbortSignal; readonly write: (text: string) => void; readonly logger: ILogger },
): Promise<string> {
  const { signal, write } = input;
  const answered = await attempt(async () =>
    eventOf(await reply.run({ signal, notify: (method, params) => write(notification(method, params)) })),
  );
  if (answered.isOk) return answered.value;
  input.logger.error("MCP request failed while streaming", errorFieldsOf(answered.error));
  return eventOf({ jsonrpc: "2.0", id: reply.id, error: jsonRpcErrorOf(answered.error, 500) });
}

/** The event stream of a forwarded request. */
function streamOf(
  reply: Extract<IMcpReply, { readonly kind: "stream" }>,
  options: { readonly signal: AbortSignal; readonly heartbeatMs: number; readonly logger: ILogger },
): Response {
  const encoder = new TextEncoder();
  const cancelled = new AbortController();
  const signal = AbortSignal.any([cancelled.signal, options.signal]);
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (text: string): void => {
        if (signal.aborted) return;
        // A stream closed in between refuses it; the abort reaches the work.
        attemptSync(() => controller.enqueue(encoder.encode(text)));
      };
      write(": stream open\n\n");
      heartbeat = setInterval(() => write(": keep-alive\n\n"), options.heartbeatMs);
      signal.addEventListener("abort", () => clearInterval(heartbeat), { once: true });
      const finish = async (): Promise<void> => {
        const last = await lastEventOf(reply, { signal, write, logger: options.logger });
        clearInterval(heartbeat);
        if (signal.aborted) return;
        write(last);
        // A stream cancelled in between cannot be closed.
        attemptSync(() => controller.close());
      };
      void finish();
    },
    cancel(reason) {
      clearInterval(heartbeat);
      cancelled.abort(reason);
    },
  });
  return new Response(body, { status: 200, headers: STREAM_HEADERS });
}

/** The event of a notification; one that cannot be serialised is dropped. */
function notification(method: string, params: Readonly<Record<string, unknown>>): string {
  const event = attemptSync(() => eventOf({ jsonrpc: "2.0", method, params }));
  return event.isOk ? event.value : "";
}

/** One server-sent event carrying a JSON-RPC message. */
function eventOf(message: unknown): string {
  return `data: ${JSON.stringify(message)}\n\n`;
}
