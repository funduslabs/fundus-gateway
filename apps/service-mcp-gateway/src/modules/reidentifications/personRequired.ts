import { FundusError } from "@funduslabs/core";

/**
 * `403` `person_required`: a service account, or an application acting for
 * a person (`act`), takes no step of a re-identification (docs/api.md rule 8).
 */
export function personRequired(): FundusError {
  return new FundusError(
    "person_required",
    "Only a person signed in as themselves can take part in a re-identification, not a service account or an application acting for someone.",
    { status: 403 },
  );
}
