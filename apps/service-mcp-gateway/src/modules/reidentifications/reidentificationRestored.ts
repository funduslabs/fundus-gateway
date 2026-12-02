import { FundusError } from "@funduslabs/core";

/** `409` `reidentification_restored`: requested before a database restore, so it was closed (ADR 0003 §3.4). */
export function reidentificationRestored(): FundusError {
  return new FundusError(
    "reidentification_restored",
    "The re-identification was requested before the database was restored and is closed; request it again.",
    { status: 409 },
  );
}
