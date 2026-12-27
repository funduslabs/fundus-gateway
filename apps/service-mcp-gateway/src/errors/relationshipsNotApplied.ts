import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `503` `relationships_not_applied`: the change is stored and its event
 * emitted, but SpiceDB has not applied it yet; the outbox keeps applying
 * it, so the answer must not claim it is in effect (.docs/api.md rule 7).
 *
 * @returns The `relationships_not_applied` request error.
 */
export function relationshipsNotApplied(): IRequestError {
  return {
    code: "relationships_not_applied",
    detail:
      "The change is recorded, but the authorisation service has not applied it yet; the gateway keeps applying it.",
  };
}
