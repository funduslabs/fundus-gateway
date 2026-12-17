import type { RequestError } from "@fundusstack/server";

/** `409` `subject_erased`: the person behind the pseudonym was deleted, so nobody can re-identify them. */
export function subjectErased(): RequestError {
  return {
    code: "subject_erased",
    detail: "The person behind this pseudonym was deleted; the pseudonym no longer leads to anyone.",
  };
}
