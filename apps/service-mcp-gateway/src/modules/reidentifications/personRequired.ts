import { FundusError } from "@fundusstack/core";

/**
 * `403` `person_required`: a service account takes no step of a
 * re-identification (.docs/api.md rule 8); a client acting for a person may.
 */
export function personRequired(): FundusError {
  return new FundusError(
    "person_required",
    "Only a person can take part in a re-identification, not a service account.",
    { status: 403 },
  );
}
