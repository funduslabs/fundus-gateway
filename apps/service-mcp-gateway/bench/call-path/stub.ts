/**
 * @file The fast upstream MCP server of the benchmark: MCP 2026-07-28 over
 * Streamable HTTP with one tool, `search`, answering `tools/list` and
 * `tools/call` at once with JSON. Unlike the stub MCP server of
 * the features (`test/support/stubs/servers/`) it records nothing and checks
 * only what a strict server must (the protocol headers match the body), so
 * its own cost stays flat at any rate. Port 4000 of its container; the
 * gateway reaches it at `http://mcp-stub:4000/mcp`, the benchmark directly
 * for the baseline. It imports nothing but Node: the smoke tests run it on a
 * plain Node image without `node_modules`.
 */
import { createServer } from "node:http";

const PROTOCOL_VERSION = "2026-07-28";

const TOOL = { name: "search", description: "Finds issues.", inputSchema: { type: "object" } };

/** A JSON-RPC message the stub answers. */
interface Request {
  readonly id?: unknown;
  readonly method?: unknown;
  readonly params?: { readonly name?: unknown };
}

function resultOf(message: Request): unknown {
  if (message.method === "tools/list") return { tools: [TOOL] };
  return { content: [{ type: "text", text: "1 issue found." }] };
}

const server = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    let message: Request;
    try {
      message = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Request;
    } catch {
      response.writeHead(400).end();
      return;
    }
    const headersMatch =
      request.headers["mcp-protocol-version"] === PROTOCOL_VERSION &&
      request.headers["mcp-method"] === message.method &&
      (message.method !== "tools/call" || request.headers["mcp-name"] === message.params?.name);
    const known = message.method === "tools/list" || message.method === "tools/call";
    const body =
      headersMatch && known
        ? { jsonrpc: "2.0", id: message.id ?? null, result: resultOf(message) }
        : { jsonrpc: "2.0", id: message.id ?? null, error: { code: -32020, message: "Header mismatch." } };
    response.writeHead(headersMatch ? 200 : 400, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  });
});
server.keepAliveTimeout = 65_000;
server.listen(4000, "0.0.0.0", () => console.log("Benchmark stub MCP server listening on port 4000"));
