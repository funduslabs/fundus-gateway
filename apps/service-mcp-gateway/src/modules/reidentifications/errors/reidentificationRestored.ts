import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `reidentification_restored`: requested before a database restore, so it was closed.
 *
 * @returns The request error, whose detail asks the caller to request it again.
 */
export function reidentificationRestored(): IRequestError {
  return {
    code: "reidentification_restored",
    detail:
      "The re-identification was requested before the database was restored and is closed; request it again.",
  };
}
