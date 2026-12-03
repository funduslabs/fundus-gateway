import type { components } from "../openapi/v1.ts";

/** Who is behind a pseudonym, as `reidentifications.reveal` shows it to the requester once. */
export type RevealedIdentity = Readonly<
  components["schemas"]["RevealedReidentificationDocument"]["meta"]["identity"]
>;
