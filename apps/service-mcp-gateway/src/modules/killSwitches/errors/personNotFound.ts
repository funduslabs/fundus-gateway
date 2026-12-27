import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `422` `subject_not_found`: the user or service account is no member of the caller's organisation.
 *
 * @returns The error, pointing at `/data/attributes/person/id`.
 */
export function personNotFound(): IRequestError {
  return {
    code: "subject_not_found",
    detail: "The person is no member of this organization.",
    source: { pointer: "/data/attributes/person/id" },
  };
}
