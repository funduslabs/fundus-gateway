/** A step of the guided tour, of whichever focus (`TOUR_STEPS`). */
export type ITourStep =
  | "overview"
  | "approvals"
  | "stopped"
  | "servers"
  | "bundles"
  | "access"
  | "blocked"
  | "observed"
  | "pseudonyms"
  | "denied"
  | "reidentifications"
  | "call"
  | "proof";
