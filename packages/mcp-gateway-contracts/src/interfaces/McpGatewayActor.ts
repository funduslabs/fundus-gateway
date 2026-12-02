/**
 * The actor of a gateway event, by id only (ADR 0003 §2): a pseudonymised
 * user, a user, a service account (with `act`, the OAuth application of its
 * token, on usage events), or the gateway itself. Which of them an event
 * type allows is in its {@link EventDefinition}.
 */
export type McpGatewayActor =
  | { type: "user"; id: string; pseudonymous: true }
  | { type: "user"; id: string }
  | { type: "service_account"; id: string; act?: string }
  | { type: "system"; id: "fundus-mcp-gateway" };
