import type { IGrantee } from "./IGrantee.ts";

/** A recommended permission an administrator accepts, with the users and teams chosen for it. */
export interface IAcceptedRecommendation {
  /** The recommendation's ID in the server's template. */
  readonly recommendation: string;
  /** The users and teams it is granted to. */
  readonly grantees: readonly IGrantee[];
}
