/**
 * @file The webhook receiver of the scripted first run (`deploy/first-run.sh`):
 * an endpoint for a tenant webhook subscription that keeps every delivery
 * in memory, answers `204`, and lists them at `GET /deliveries` with their
 * Standard Webhooks headers and raw body, so the script checks the
 * signature itself. On port 4100 of its container, reached by the platform
 * at `http://webhook-receiver:4100/webhook`. No dependencies: it runs with
 * plain Node, also as its own image on kind (`fixtures.Dockerfile`).
 */
import { createServer } from "node:http";

/** Port of the receiver. */
const PORT = 4100;

/** Deliveries kept at most; older ones are dropped. */
const MAX_DELIVERIES = 1000;

/** A delivery as the platform posted it. */
interface Delivery {
  readonly id: string | undefined;
  readonly timestamp: string | undefined;
  readonly signature: string | undefined;
  readonly body: string;
}

const deliveries: Delivery[] = [];

const header = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

createServer((request, response) => {
  const path = new URL(request.url ?? "/", "http://receiver").pathname;
  if (request.method === "GET" && path === "/health") {
    response.writeHead(204).end();
    return;
  }
  if (request.method === "GET" && path === "/deliveries") {
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(deliveries));
    return;
  }
  if (request.method !== "POST" || path !== "/webhook") {
    response.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    deliveries.push({
      id: header(request.headers["webhook-id"]),
      timestamp: header(request.headers["webhook-timestamp"]),
      signature: header(request.headers["webhook-signature"]),
      body: Buffer.concat(chunks).toString("utf8"),
    });
    if (deliveries.length > MAX_DELIVERIES) deliveries.shift();
    response.writeHead(204).end();
  });
}).listen(PORT, "0.0.0.0", () => {
  console.log(`Webhook receiver listening on port ${PORT}`);
});
