/**
 * @file A recording webhook endpoint for the real platform, run by plain
 * Node in a container on the run's network (`startWebhookReceiver`). The
 * tenants of `@platform` scenarios subscribe it to the product's events; it
 * answers every `POST` with `204` and keeps the JSON body, the event the
 * platform delivered. `GET /events?tenantId=<id>` lists the events of one
 * tenant, oldest first. It listens on `PORT`.
 */
import { createServer, type IncomingMessage } from "node:http";

/** The delivered events, oldest first. */
const events: { readonly tenantId?: unknown }[] = [];

/** The body of a request as text. */
async function readText(request: IncomingMessage): Promise<string> {
  const parts: Buffer[] = [];
  for await (const chunk of request) parts.push(chunk as Buffer);
  return Buffer.concat(parts).toString("utf8");
}

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://receiver");
  if (request.method === "GET" && url.pathname === "/events") {
    const tenantId = url.searchParams.get("tenantId");
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(events.filter((event) => event.tenantId === tenantId)));
    return;
  }
  if (request.method !== "POST") {
    response.writeHead(404).end();
    return;
  }
  void readText(request).then((text) => {
    events.push(JSON.parse(text) as { tenantId?: unknown });
    response.writeHead(204).end();
  });
}).listen(Number(process.env["PORT"]), "0.0.0.0");
