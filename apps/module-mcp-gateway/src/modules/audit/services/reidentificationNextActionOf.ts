import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";

/**
 * What the session is to do about a request: decide it, reveal it, or nothing.
 * @param request The re-identification request.
 * @param sessionId The id of the session's principal.
 * @returns The next action of the session, if any.
 */
export function reidentificationNextActionOf(
  request: IReidentification,
  sessionId: string,
): "decide" | "reveal" | undefined {
  const isMine = request.requester.id === sessionId;
  if (request.status === "requested" && !isMine) return "decide";
  if (request.status === "approved" && isMine) return "reveal";
  return undefined;
}
