import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.catalog.detail`. */
const DETAIL = "pages.catalog.detail";

/**
 * The text of a refused connection attempt, naming the next step.
 * @param error The error of the attempt.
 * @returns The key of the text.
 */
export function catalogConnectFailureOf(error: unknown): string {
  const refusal = apiErrorOf(error);
  if (refusal === undefined) return `${DETAIL}.connectFailed`;
  if (refusal.status === 404) return `${DETAIL}.connectNotFound`;
  if (refusal.code === "connection_not_required") return `${DETAIL}.connectNotRequired`;
  if (refusal.code === "connections_unavailable") return `${DETAIL}.connectUnavailable`;
  return `${DETAIL}.connectFailed`;
}
