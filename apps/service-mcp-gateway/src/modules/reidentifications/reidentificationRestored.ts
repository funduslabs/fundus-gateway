import { FundusError } from "@fundusstack/core";

/** `409` `reidentification_restored`: requested before a database restore, so it was closed. */
export function reidentificationRestored(): FundusError {
  return new FundusError(
    "reidentification_restored",
    "The re-identification was requested before the database was restored and is closed; request it again.",
    { status: 409 },
  );
}
