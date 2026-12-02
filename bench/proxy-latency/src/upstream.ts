import { createServer } from "node:http";
import { settings } from "./settings.ts";

/**
 * The fast stub upstream MCP server: answers every `POST` with a JSON-RPC
 * result for the request's id, without delay. The baseline ("direct") is
 * measured against it.
 */
const server = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    let id: unknown = null;
    try {
      id = (JSON.parse(Buffer.concat(chunks).toString("utf8")) as { id?: unknown }).id ?? null;
    } catch {
      id = null;
    }
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id,
      result: { content: [{ type: "text", text: "ok" }], isError: false },
    });
    response.writeHead(200, {
      "content-type": "application/json",
      "content-length": Buffer.byteLength(body),
    });
    response.end(body);
  });
});
server.keepAliveTimeout = 65_000;
server.listen(settings.upstreamPort, "127.0.0.1");
