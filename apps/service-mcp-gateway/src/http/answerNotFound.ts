import { toHttpError } from "@fundusstack/server";
import type { HTTPError } from "nitro/h3";

/**
 * Answers `404` `not_found` like an unknown path; the handler of the
 * component carrier routes, which exist only for their metadata. It
 * returns the error, which h3 answers like a thrown one.
 */
export function answerNotFound(): HTTPError {
  return toHttpError({ code: "not_found", detail: "Not found." });
}
