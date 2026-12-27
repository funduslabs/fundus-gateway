import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `server_status_transition_forbidden`: the server's status does not allow this change.
 *
 * @param from - The server's current status.
 * @param to - The status the request asked for.
 * @returns The request error, pointing at `/data/attributes/status`.
 */
export function serverStatusTransitionForbidden(from: string, to: string): IRequestError {
  return {
    code: "server_status_transition_forbidden",
    detail: `A server that is ${from} cannot become ${to}.`,
    source: { pointer: "/data/attributes/status" },
  };
}
