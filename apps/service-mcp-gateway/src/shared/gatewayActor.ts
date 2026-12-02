import { eventSource } from "@funduslabs/mcp-gateway-contracts";

/** The gateway itself as the actor of what its definition check changes and asks for (ADR 0013 §4), and of the closing of a re-identification (ADR 0003 §3.6). */
export const gatewayActor = { type: "system", id: eventSource } as const;
