import { FundusError } from "@fundusstack/core";

/**
 * `503` `relationships_not_applied`: the change is stored and its event
 * emitted, but SpiceDB has not applied it yet; the outbox keeps applying
 * it, so the answer must not claim it is in effect (.docs/api.md rule 7).
 */
export function relationshipsNotApplied(): FundusError {
  return new FundusError(
    "relationships_not_applied",
    "The change is recorded, but the authorisation service has not applied it yet; the gateway keeps applying it.",
    { status: 503 },
  );
}
