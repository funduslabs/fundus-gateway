import type { IApproval } from "@fundusstack/mcp-gateway-sdk";

/** The snapshot of a server's request: its URL, credential mode and tools. */
export type ServerSnapshot = Extract<IApproval["snapshot"], { url: string }>;
