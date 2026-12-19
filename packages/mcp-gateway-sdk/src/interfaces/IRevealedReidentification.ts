import type { IReidentification } from "./IReidentification.ts";
import type { IRevealedIdentity } from "./IRevealedIdentity.ts";

/** The answer of `reidentifications.reveal`: the re-identification, now `revealed`, and the identity. */
export interface IRevealedReidentification {
  /** The re-identification. */
  readonly reidentification: IReidentification;
  /** Who is behind the pseudonym; shown once, never cached. */
  readonly identity: IRevealedIdentity;
}
