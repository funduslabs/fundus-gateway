/**
 * The OCSF mapping of an export (ADR 0030): each record is one event of the
 * class API Activity (6003, category Application Activity) of OCSF
 * 1.10.0, with the profile Security Control for the gateway's decision.
 */
export const ocsf = {
  /** The OCSF schema version of the events. */
  version: "1.10.0",
  /** The profiles the events use. */
  profiles: ["security_control"],
  categoryUid: 6,
  categoryName: "Application Activity",
  classUid: 6003,
  className: "API Activity",
} as const;
