import type { McpMethodHandler } from "../interfaces/McpMethodHandler.ts";
import { discoverServer } from "./discoverServer.ts";

/**
 * The request methods the endpoint serves, each with its handler (ADR 0002
 * §2.5). Listing and calling tools, prompts, resources and completion join
 * with their own work; until then they answer `404` `-32601` like every
 * other method, and `server/discover` does not announce them.
 */
const handlers: Record<string, McpMethodHandler> = {
  "server/discover": (context) => discoverServer(context, Object.keys(handlers)),
};

export const mcpMethods: Readonly<Record<string, McpMethodHandler>> = handlers;
