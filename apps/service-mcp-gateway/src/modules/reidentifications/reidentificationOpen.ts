import { FundusError } from "@fundusstack/core";

/** `409` `reidentification_open`: a request for the pseudonym waits for its decision already. */
export function reidentificationOpen(): FundusError {
  return new FundusError(
    "reidentification_open",
    "A re-identification of this pseudonym is waiting for a decision already.",
    { status: 409 },
  );
}
