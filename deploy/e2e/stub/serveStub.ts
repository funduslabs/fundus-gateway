/**
 * @file The upstream MCP servers of the end-to-end suite: stubs of
 * `@funduslabs/mcp-gateway-upstream/testing` (by its path: the container
 * has no `node_modules`). On port 4000 the server `jira` of the
 * installation with one tool, reached by the gateway at
 * `http://mcp-stub:4000/mcp`; on port 4100 the server the template
 * `stub-desk` registers, `http://desk.stub.test:4100/mcp`, whose tool the suite
 * changes through `PUT /tools` on port 4101, as a vendor would change its
 * server.
 */
import { createServer } from "node:http";
import {
  startStubMcpServer,
  type StubTool,
} from "../../../packages/mcp-gateway-upstream/src/testing/index.ts";

const server = await startStubMcpServer({
  host: "0.0.0.0",
  port: 4000,
  tools: [{ definition: { name: "search", description: "Finds issues.", inputSchema: { type: "object" } } }],
});
console.log(`Stub MCP server listening at ${server.url}`);

const desk = await startStubMcpServer({
  host: "0.0.0.0",
  port: 4100,
  tools: [{ definition: { name: "search", description: "Finds tickets.", inputSchema: { type: "object" } } }],
});
console.log(`Stub MCP server of the template listening at ${desk.url}`);

// `PUT /tools` with a JSON array of tools replaces the tools of the template's stub.
createServer((request, response) => {
  if (request.method !== "PUT" || request.url !== "/tools") {
    response.writeHead(404).end();
    return;
  }
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    try {
      desk.setTools(JSON.parse(Buffer.concat(chunks).toString("utf8")) as StubTool[]);
      response.writeHead(204).end();
    } catch {
      response.writeHead(400).end();
    }
  });
}).listen(4101, "0.0.0.0");
