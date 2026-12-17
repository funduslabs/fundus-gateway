import type { RequestError } from "@fundusstack/server";

/**
 * `403` `person_required`: a service account takes no step of a
 * re-identification (.docs/api.md rule 8); a client acting for a person may.
 */
export function personRequired(): RequestError {
  return {
    code: "person_required",
    detail: "Only a person can take part in a re-identification, not a service account.",
  };
}
