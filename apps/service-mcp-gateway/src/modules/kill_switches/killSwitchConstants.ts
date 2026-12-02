/**
 * What a kill switch stops (ADR 0001 §6): a server, a tool, or a person
 * (a user or a service account). Prompts are stopped once they are stored
 * (FUN-72); the event catalogue already names the scope.
 */
export const killSwitchScopes = ["server", "tool", "person"] as const;

/** Who can be stopped as a person: the subjects of `gateway#blocked`. */
export const personTypes = ["user", "service_account"] as const;

/**
 * Where a kill switch stands: `active` from its trigger, `releasing` from
 * its release until SpiceDB confirmed the deletion of its relationships,
 * then `released`. An `active` or `releasing` kill switch stops its target.
 */
export const killSwitchStatuses = ["active", "releasing", "released"] as const;

/** The relation of the kill switch on every object of the schema fragment (ADR 0001 §2). */
export const blockedRelation = "blocked";

/** The wildcard subjects of a server or tool kill switch, which stops it for everyone (ADR 0001 §2). */
export const everyone = ["user:*", "service_account:*"] as const;

/**
 * The type under which a release is queued in the outbox
 * (`kill_switches/kill_switch:<id>`): its ZedToken store marks the kill
 * switch `released` once SpiceDB confirmed the deletion.
 */
export const killSwitchRecordType = "kill_switches/kill_switch";
