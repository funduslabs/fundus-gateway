import { eventSource } from "@fundusstack/mcp-gateway-contracts";

/** The gateway itself as the actor of what its definition check changes and asks for, and of the closing of a re-identification. */
export const gatewayActor = { type: "system", id: eventSource } as const;
