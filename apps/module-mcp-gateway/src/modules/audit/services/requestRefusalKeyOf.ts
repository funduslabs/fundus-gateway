import { isFundusError } from "../../../services/isFundusError.ts";

/** Texts of `pages.audit.request`. */
const REQUEST = "pages.audit.request";

/**
 * The message of a refused re-identification request, naming the next step.
 * @param error The error of the request.
 * @returns The key of the message.
 */
export function requestRefusalKeyOf(error: unknown): string {
  if (!isFundusError(error)) return `${REQUEST}.error.unknown`;
  if (
    error.code === "reidentification_open" ||
    error.code === "subject_erased" ||
    error.code === "person_required"
  )
    return `${REQUEST}.error.${error.code}`;
  if (error.status === 403) return `${REQUEST}.error.forbidden`;
  if (error.status === 400 || error.status === 422) return `${REQUEST}.error.invalid`;
  if (error.status === 404) return `${REQUEST}.error.notFound`;
  return `${REQUEST}.error.unknown`;
}
