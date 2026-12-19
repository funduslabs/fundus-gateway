/**
 * Where a kill switch stands: `active` from its trigger, `releasing` from
 * its release until SpiceDB confirmed the deletion of its relationships,
 * then `released`. An `active` or `releasing` kill switch stops its target.
 */
export const KILL_SWITCH_STATUSES = ["active", "releasing", "released"] as const;
