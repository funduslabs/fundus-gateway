import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `subject_erased`: the person behind the pseudonym was deleted, so nobody can re-identify them.
 *
 * @returns The request error, without a source.
 */
export function subjectErased(): IRequestError {
  return {
    code: "subject_erased",
    detail: "The person behind this pseudonym was deleted; the pseudonym no longer leads to anyone.",
  };
}
