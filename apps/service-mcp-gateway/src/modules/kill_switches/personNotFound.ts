import { FundusError } from "@fundusstack/core";

/** `422` `subject_not_found`: the user or service account is no member of the caller's organisation. */
export function personNotFound(): FundusError {
  return new FundusError("subject_not_found", "The person is no member of this organization.", {
    status: 422,
    details: { source: { pointer: "/data/attributes/person/id" } },
  });
}
