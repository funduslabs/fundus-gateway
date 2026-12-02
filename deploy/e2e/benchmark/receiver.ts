/**
 * @file The tenant's webhook receiver of the benchmark, subscribed to
 * `mcp_gateway.*`: for every `mcp_gateway.tool_called` it keeps the audit
 * record id of the event and how long after `occurredAt` it arrived.
 * `GET /stats` returns the count and duplicates, `GET /lags` by audit
 * record id the lag and arrival time (epoch milliseconds) of the first
 * delivery and how many arrived, `POST /reset` clears everything. The
 * signature is not verified: the receiver only measures. Port 4001 of its
 * container; the platform posts to `http://10.89.251.20:4001/hook`.
 */
import { createServer } from "node:http";

const EVENT_TYPE = "mcp_gateway.tool_called";

/** By audit record id: lag and arrival time of the first delivery, and how many arrived. */
const lags = new Map<string, { readonly lag: number; readonly at: number; count: number }>();
let duplicates = 0;

const server = createServer((request, response) => {
  const path = request.url ?? "/";
  if (request.method === "GET" && path === "/stats") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ delivered: lags.size, duplicates }));
    return;
  }
  if (request.method === "GET" && path === "/lags") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(Object.fromEntries(lags)));
    return;
  }
  if (request.method === "POST" && path === "/reset") {
    lags.clear();
    duplicates = 0;
    response.writeHead(204).end();
    return;
  }
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const now = Date.now();
    try {
      const event = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        readonly type?: string;
        readonly occurredAt?: string;
        readonly data?: { readonly auditRecordId?: string };
      };
      const id = event.data?.auditRecordId;
      if (event.type === EVENT_TYPE && id !== undefined && event.occurredAt !== undefined) {
        const seen = lags.get(id);
        if (seen === undefined) lags.set(id, { lag: now - Date.parse(event.occurredAt), at: now, count: 1 });
        else {
          seen.count += 1;
          duplicates += 1;
        }
      }
    } catch {
      // Not an event; answered like one, so the platform does not retry it.
    }
    response.writeHead(204).end();
  });
});
server.listen(4001, "0.0.0.0", () => console.log("Benchmark webhook receiver listening on port 4001"));
