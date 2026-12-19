import type { IClientSetup } from "@fundusstack/mcp-gateway-sdk";

/** The clients of a setup, in the order of their tabs. */
export const catalogClients = [
  "claude",
  "cursor",
  "vscode",
  "generic",
] as const satisfies readonly (keyof IClientSetup["clients"])[];
