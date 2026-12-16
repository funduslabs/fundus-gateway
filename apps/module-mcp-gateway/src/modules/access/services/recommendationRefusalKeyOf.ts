import { isFundusError } from "../../../services/isFundusError.ts";

/** Texts of `pages.access.recommended`. */
const RECOMMENDED = "pages.access.recommended";

/**
 * The message of a refused application of a recommendation, naming the next step.
 * @param error Why the gateway refused the application.
 * @returns The key of the message in `pages.access.recommended`.
 */
export function recommendationRefusalKeyOf(error: unknown): string {
  if (isFundusError(error) && error.status === 412) return `${RECOMMENDED}.errorChanged`;
  if (isFundusError(error) && error.code === "grantee_unknown") return `${RECOMMENDED}.errorGrantee`;
  if (isFundusError(error) && error.code === "server_without_template")
    return `${RECOMMENDED}.errorNoTemplate`;
  if (isFundusError(error) && error.code === "server_tools_not_discovered")
    return `${RECOMMENDED}.errorNotDiscovered`;
  return `${RECOMMENDED}.errorUnknown`;
}
