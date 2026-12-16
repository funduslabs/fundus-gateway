import { FundusError } from "@fundusstack/core";

/** `422` `subject_not_found`: the user, service account or team is no member of the caller's organisation. */
export function subjectNotFound(): FundusError {
  return new FundusError("subject_not_found", "The subject is no member of this organization.", {
    status: 422,
    details: { source: { pointer: "/data/attributes/subject/id" } },
  });
}
