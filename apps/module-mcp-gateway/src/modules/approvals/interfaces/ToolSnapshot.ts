import type { Approval } from "@fundusstack/mcp-gateway-sdk";

/** The snapshot of a tool's request: its previous and current definition. */
export type ToolSnapshot = Extract<Approval["snapshot"], { tool: unknown }>;
