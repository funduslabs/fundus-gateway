import type { McpMethodHandler } from "../interfaces/McpMethodHandler.ts";
import { callTool } from "./callTool.ts";
import { discoverServer } from "./discoverServer.ts";
import { listTools } from "./listTools.ts";

/**
 * The request methods the endpoint serves, each with its handler (ADR 0002
 * §2.5). Prompts, resources and completion join with their own work;
 * until then they answer `404` `-32601` like every
 * other method, and `server/discover` does not announce them.
 */
const handlers: Record<string, McpMethodHandler> = {
  "server/discover": (context) => discoverServer(context, Object.keys(handlers)),
  "tools/list": listTools,
  "tools/call": callTool,
};

export const mcpMethods: Readonly<Record<string, McpMethodHandler>> = handlers;
