import type { IRevealedIdentity } from "@fundusstack/mcp-gateway-sdk";

/** A client of a revealed identity: the client of one cited call, with its label, name and id as far as known. */
export type IRevealedClient = Readonly<IRevealedIdentity["clients"][number]>;
