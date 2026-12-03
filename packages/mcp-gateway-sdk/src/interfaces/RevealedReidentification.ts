import type { Reidentification } from "./Reidentification.ts";
import type { RevealedIdentity } from "./RevealedIdentity.ts";

/** The answer of `reidentifications.reveal`: the re-identification, now `revealed`, and the identity. */
export interface RevealedReidentification {
  /** The re-identification. */
  readonly reidentification: Reidentification;
  /** Who is behind the pseudonym; shown once, never cached. */
  readonly identity: RevealedIdentity;
}
