import type { components } from "../generated/v1.ts";

/** Who is behind a pseudonym, as `reidentifications.reveal` shows it to the requester once. */
export type IRevealedIdentity = Readonly<
  components["schemas"]["RevealedReidentificationDocument"]["meta"]["identity"]
>;
