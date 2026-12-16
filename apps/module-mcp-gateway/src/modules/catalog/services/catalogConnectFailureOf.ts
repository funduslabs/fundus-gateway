import { isFundusError } from "../../../services/isFundusError.ts";

/** Texts of `pages.catalog.detail`. */
const DETAIL = "pages.catalog.detail";

/**
 * The text of a refused connection attempt, naming the next step.
 * @param error The error of the attempt.
 * @returns The key of the text.
 */
export function catalogConnectFailureOf(error: unknown): string {
  if (!isFundusError(error)) return `${DETAIL}.connectFailed`;
  if (error.status === 404) return `${DETAIL}.connectNotFound`;
  if (error.code === "connection_not_required") return `${DETAIL}.connectNotRequired`;
  if (error.code === "connections_unavailable") return `${DETAIL}.connectUnavailable`;
  return `${DETAIL}.connectFailed`;
}
