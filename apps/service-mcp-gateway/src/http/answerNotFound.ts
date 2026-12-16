import { FundusError } from "@fundusstack/core";

/**
 * Answers `404` `not_found` like an unknown path; the handler of the
 * component carrier routes, which exist only for their metadata.
 */
export function answerNotFound(): never {
  throw new FundusError("not_found", "Not found.");
}
