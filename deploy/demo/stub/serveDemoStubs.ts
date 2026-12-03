/**
 * @file The upstream MCP servers of the local demo (`deploy/demo`): stubs of
 * `@funduslabs/mcp-gateway-upstream/testing` (by its path: the container
 * has no `node_modules`), one port per server, each reached by the gateway
 * under its own host name (`demo/compose.yaml`). The seed changes a tool's
 * definition through `PUT /servers/{name}/tools` on port 4101, as a vendor
 * would change its server. Every name and record is invented.
 */
import { createServer } from "node:http";
import {
  startStubMcpServer,
  type StubMcpServer,
  type StubTool,
} from "../../../packages/mcp-gateway-upstream/src/testing/index.ts";
import { demoServers } from "./demoServers.ts";

const running = new Map<string, StubMcpServer>();
for (const [name, server] of Object.entries(demoServers)) {
  const stub = await startStubMcpServer({ host: "0.0.0.0", port: server.port, tools: server.tools });
  running.set(name, stub);
  console.log(`Stub MCP server ${name} listening on port ${server.port}`);
}

// `PUT /servers/{name}/tools` with a JSON array of tools replaces that server's tools.
createServer((request, response) => {
  const name = /^\/servers\/([a-z0-9-]+)\/tools$/u.exec(request.url ?? "")?.[1];
  const stub = name === undefined ? undefined : running.get(name);
  if (request.method !== "PUT" || stub === undefined) {
    response.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    try {
      stub.setTools(JSON.parse(Buffer.concat(chunks).toString("utf8")) as StubTool[]);
      response.writeHead(204).end();
    } catch {
      response.writeHead(400).end();
    }
  });
}).listen(4101, "0.0.0.0", () => {
  console.log("Stub control listening on port 4101");
});
