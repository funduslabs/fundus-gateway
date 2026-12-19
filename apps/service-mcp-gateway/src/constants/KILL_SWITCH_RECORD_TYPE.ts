/**
 * The type under which a release is queued in the outbox
 * (`kill_switches/kill_switch:<id>`): its ZedToken store marks the kill
 * switch `released` once SpiceDB confirmed the deletion.
 */
export const KILL_SWITCH_RECORD_TYPE = "kill_switches/kill_switch";
