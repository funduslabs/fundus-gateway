/**
 * What a kill switch stops: a server, a tool, or a person
 * (a user or a service account). Prompts are stopped once they are stored
 * (FUN-72); the event catalogue already names the scope.
 */
export const KILL_SWITCH_SCOPES = ["server", "tool", "person"] as const;
