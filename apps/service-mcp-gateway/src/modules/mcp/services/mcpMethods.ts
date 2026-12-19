import type { IMcpMethodHandler } from "../interfaces/IMcpMethodHandler.ts";
import { callTool } from "./callTool.ts";
import { discoverServer } from "./discoverServer.ts";
import { listTools } from "./listTools.ts";

/**
 * The request methods the endpoint serves, each with its handler. Prompts, resources and completion join with their own work;
 * until then they answer `404` `-32601` like every
 * other method, and `server/discover` does not announce them.
 */
const handlers: Record<string, IMcpMethodHandler> = {
  "server/discover": (context) => discoverServer(context, Object.keys(handlers)),
  "tools/list": listTools,
  "tools/call": callTool,
};

/** The handlers of the request methods the endpoint serves, by method name (`handlers`). */
export const mcpMethods: Readonly<Record<string, IMcpMethodHandler>> = handlers;
