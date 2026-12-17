import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.audit.request`. */
const REQUEST = "pages.audit.request";

/**
 * The message of a refused re-identification request, naming the next step.
 * @param error The error of the request.
 * @returns The key of the message.
 */
export function requestRefusalKeyOf(error: unknown): string {
  const refusal = apiErrorOf(error);
  if (refusal === undefined) return `${REQUEST}.error.unknown`;
  if (
    refusal.code === "reidentification_open" ||
    refusal.code === "subject_erased" ||
    refusal.code === "person_required"
  )
    return `${REQUEST}.error.${refusal.code}`;
  if (refusal.status === 403) return `${REQUEST}.error.forbidden`;
  if (refusal.status === 400 || refusal.status === 422) return `${REQUEST}.error.invalid`;
  if (refusal.status === 404) return `${REQUEST}.error.notFound`;
  return `${REQUEST}.error.unknown`;
}
