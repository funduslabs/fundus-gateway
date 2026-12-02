/**
 * @file The upstream MCP server of the end-to-end suite: the stub of
 * `@funduslabs/mcp-gateway-upstream/testing` (by its path: the container
 * has no `node_modules`) with one tool, on port 4000 of its
 * container, reached by the gateway at `http://mcp-stub:4000/mcp`.
 */
import { startStubMcpServer } from "../../../packages/mcp-gateway-upstream/src/testing/index.ts";

const server = await startStubMcpServer({
  host: "0.0.0.0",
  port: 4000,
  tools: [{ definition: { name: "search", description: "Finds issues.", inputSchema: { type: "object" } } }],
});
console.log(`Stub MCP server listening at ${server.url}`);
