/**
 * @file The upstream MCP servers of the local demo (`deploy/demo`): stubs of
 * the service's features (`apps/service-mcp-gateway/test/support/stubs/servers/`;
 * its container mounts the checkout), one port per server, each reached by the gateway
 * under its own host name (`deploy/demo/compose.yaml`). The seed changes a tool's
 * definition through `PUT /servers/{name}/tools` on port 4101, as a vendor
 * would change its server; changed tools are kept in `STATE_FILE` (a
 * volume), so a restart does not undo the change. Every name and record is
 * invented.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { startStubMcpServer } from "../../apps/service-mcp-gateway/test/support/stubs/servers/startStubMcpServer.ts";
import type { StubMcpServer } from "../../apps/service-mcp-gateway/test/support/stubs/servers/interfaces/StubMcpServer.ts";
import type { StubTool } from "../../apps/service-mcp-gateway/test/support/stubs/servers/interfaces/StubTool.ts";
import { demoServers } from "./demoServers.ts";

/** Where changed tools are kept between restarts. */
const STATE_FILE = process.env["DEMO_STUBS_STATE"] ?? "/home/node/demo-stubs.json";

/** The tools changed through the control port, by server. */
const changed: Record<string, StubTool[]> = (() => {
  try {
    return JSON.parse(readFileSync(STATE_FILE, "utf8")) as Record<string, StubTool[]>;
  } catch {
    return {};
  }
})();

const running = new Map<string, StubMcpServer>();
for (const [name, server] of Object.entries(demoServers)) {
  const stub = await startStubMcpServer({
    host: "0.0.0.0",
    port: server.port,
    tools: changed[name] ?? server.tools,
  });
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
      const tools = JSON.parse(Buffer.concat(chunks).toString("utf8")) as StubTool[];
      stub.setTools(tools);
      changed[name ?? ""] = tools;
      writeFileSync(STATE_FILE, JSON.stringify(changed));
      response.writeHead(204).end();
    } catch {
      response.writeHead(400).end();
    }
  });
}).listen(4101, "0.0.0.0", () => {
  console.log("Stub control listening on port 4101");
});
