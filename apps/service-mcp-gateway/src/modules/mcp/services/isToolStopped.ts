import type { CallableTool } from "../interfaces/CallableTool.ts";

/**
 * Whether PostgreSQL holds the tool as stopped: by a kill switch, on its
 * own or with its server, or as a tool of a blocked server. It never
 * refuses a call; it only explains a refusal SpiceDB made (`toolStopped`).
 */
export function isToolStopped(tool: CallableTool): boolean {
  return tool.stopped || tool.serverStatus === "blocked";
}
