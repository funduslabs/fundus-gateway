import type { RequestError } from "@fundusstack/server";

/** `409` `reidentification_restored`: requested before a database restore, so it was closed. */
export function reidentificationRestored(): RequestError {
  return {
    code: "reidentification_restored",
    detail:
      "The re-identification was requested before the database was restored and is closed; request it again.",
  };
}
