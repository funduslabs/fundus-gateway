import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `reidentification_open`: a request for the pseudonym waits for its decision already.
 *
 * @returns The request error, without a source.
 */
export function reidentificationOpen(): IRequestError {
  return {
    code: "reidentification_open",
    detail: "A re-identification of this pseudonym is waiting for a decision already.",
  };
}
