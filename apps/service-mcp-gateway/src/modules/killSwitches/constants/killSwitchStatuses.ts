/**
 * Where a kill switch stands: `active` from its trigger, `releasing` from
 * its release until SpiceDB confirmed the deletion of its relationships,
 * then `released`. An `active` or `releasing` kill switch stops its target.
 */
export const killSwitchStatuses = ["active", "releasing", "released"] as const;
