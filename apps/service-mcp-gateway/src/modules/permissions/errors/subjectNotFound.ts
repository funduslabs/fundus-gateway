import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `422` `subject_not_found`: the user, service account or team is no member of the caller's organisation.
 *
 * @returns The request error, pointing at the subject's ID in the request document.
 */
export function subjectNotFound(): IRequestError {
  return {
    code: "subject_not_found",
    detail: "The subject is no member of this organization.",
    source: { pointer: "/data/attributes/subject/id" },
  };
}
