/**
 * The actor of a gateway event, by id only: a pseudonymised user (a
 * pseudonym, `psn_…`, as id), a user, a service account (with `act`, the
 * OAuth application of its token, on usage events), or the gateway itself.
 * Which of them an event type allows is in its {@link IEventDefinition}.
 */
export type IMcpGatewayActor =
  | { type: "user"; id: string }
  | { type: "service_account"; id: string; act?: { sub: string } }
  | { type: "system" };
