import { request } from "node:http";
import {
  type ISendHttpRequestArgs,
  type IReceivedResponse,
  toReceivedResponse,
} from "@fundusstack/testing-sdk/steps";

/**
 * Sends one HTTP request to 127.0.0.1 like `sendHttpRequest` of
 * `@fundusstack/testing-sdk/steps`, and also says when its status and headers arrived,
 * when the first event of an event stream arrived and when its body ended, in milliseconds after it was sent: whether a
 * stream began before its answer was ready. `signal` closes the connection,
 * as a client that goes away; the promise then fails.
 */
export function sendTimedHttpRequest(
  input: ISendHttpRequestArgs & { readonly signal?: AbortSignal },
): Promise<{
  readonly response: IReceivedResponse;
  readonly headersAfterMs: number;
  readonly firstEventAfterMs: number | undefined;
  readonly endedAfterMs: number;
}> {
  const started = performance.now();
  return new Promise((resolve, reject) => {
    const outgoing = request(
      {
        host: "127.0.0.1",
        port: input.port,
        method: input.method,
        path: input.path,
        headers: {
          ...input.headers,
          host: input.host,
          ...(input.body === undefined ? {} : { "content-length": String(Buffer.byteLength(input.body)) }),
        },
        ...(input.signal === undefined ? {} : { signal: input.signal }),
      },
      (incoming) => {
        const headersAfterMs = performance.now() - started;
        const parts: Buffer[] = [];
        let firstEventAfterMs: number | undefined;
        incoming.on("data", (chunk: Buffer) => {
          parts.push(chunk);
          // The first event of an event stream: a `data:` line, as it arrives, not when the body ends.
          if (
            firstEventAfterMs === undefined &&
            /(?:^|\n)data:/u.test(Buffer.concat(parts).toString("utf8"))
          ) {
            firstEventAfterMs = performance.now() - started;
          }
        });
        incoming.on("error", reject);
        incoming.on("end", () => {
          resolve({
            response: toReceivedResponse({ incoming, body: Buffer.concat(parts).toString("utf8") }),
            headersAfterMs,
            firstEventAfterMs,
            endedAfterMs: performance.now() - started,
          });
        });
      },
    );
    outgoing.on("error", reject);
    outgoing.end(input.body);
  });
}
