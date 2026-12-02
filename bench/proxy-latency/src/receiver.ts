import { createServer } from "node:http";
import { settings } from "./settings.ts";

/**
 * The tenant's webhook receiver: records, for every delivered event of the
 * benchmark's type, how long after `occurredAt` it arrived. `GET /stats`
 * returns the count and the lag percentiles, `?reset` clears them. The
 * signature is not verified: the receiver only measures. `GET /ids` lists
 * the ids received, for reconciling them with the ids the gateway committed.
 */
const lags: number[] = [];
const seen = new Set<string>();
let duplicates = 0;

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", settings.receiverUrl);
  if (request.method === "GET" && url.pathname === "/ids") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify([...seen]));
    return;
  }
  if (request.method === "GET" && url.pathname === "/stats") {
    const sorted = lags.toSorted((a, b) => a - b);
    const at = (q: number): number | null =>
      sorted.length === 0 ? null : sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
    const body = JSON.stringify({
      delivered: lags.length,
      duplicates,
      lagMs: { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) },
    });
    if (url.searchParams.has("reset")) {
      lags.length = 0;
      seen.clear();
      duplicates = 0;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(body);
    return;
  }
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const now = Date.now();
    try {
      const event = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        id: string;
        type: string;
        occurredAt: string;
      };
      if (event.type === settings.eventType) {
        if (seen.has(event.id)) duplicates += 1;
        else {
          seen.add(event.id);
          lags.push(now - Date.parse(event.occurredAt));
        }
      }
    } catch {
      // Not an event; answered like one.
    }
    response.writeHead(204);
    response.end();
  });
});
server.listen(settings.receiverPort, "127.0.0.1");
