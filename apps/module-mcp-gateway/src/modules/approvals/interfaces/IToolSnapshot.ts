import type { IApproval } from "@fundusstack/mcp-gateway-sdk";

/** The snapshot of a tool's request: its previous and current definition. */
export type IToolSnapshot = Extract<IApproval["snapshot"], { tool: unknown }>;
