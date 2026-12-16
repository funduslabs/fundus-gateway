import { isFundusError } from "../../../services/isFundusError.ts";

/** Texts of `pages.access.grant`. */
const GRANT = "pages.access.grant";

/**
 * The message of a refused grant, naming the next step.
 * @param error Why the gateway refused the grant.
 * @returns The key of the message in `pages.access.grant`.
 */
export function grantRefusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.code === "permission_exists") return `${GRANT}.errorExists`;
  if (isFundusError(error) && error.code === "subject_not_found") return `${GRANT}.errorSubject`;
  if (isFundusError(error) && error.code === "relationships_not_applied") return `${GRANT}.errorNotApplied`;
  if (isFundusError(error) && error.status === 404) return `${GRANT}.errorForbidden`;
  return `${GRANT}.errorUnknown`;
}
