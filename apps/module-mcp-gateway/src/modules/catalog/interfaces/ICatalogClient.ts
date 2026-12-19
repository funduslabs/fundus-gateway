import type { IClientSetup } from "@fundusstack/mcp-gateway-sdk";

/** A client of a setup, such as `claude` or `vscode`. */
export type ICatalogClient = keyof IClientSetup["clients"];
