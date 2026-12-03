import { FundusError } from "@funduslabs/core";

/** `409` `subject_erased`: the person behind the pseudonym was deleted, so nobody can re-identify them (ADR 0003 §3.1). */
export function subjectErased(): FundusError {
  return new FundusError(
    "subject_erased",
    "The person behind this pseudonym was deleted; the pseudonym no longer leads to anyone.",
    { status: 409 },
  );
}
