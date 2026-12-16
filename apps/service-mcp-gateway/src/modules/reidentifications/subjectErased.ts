import { FundusError } from "@fundusstack/core";

/** `409` `subject_erased`: the person behind the pseudonym was deleted, so nobody can re-identify them. */
export function subjectErased(): FundusError {
  return new FundusError(
    "subject_erased",
    "The person behind this pseudonym was deleted; the pseudonym no longer leads to anyone.",
    { status: 409 },
  );
}
