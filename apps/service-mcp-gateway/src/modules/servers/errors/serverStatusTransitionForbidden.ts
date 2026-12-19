import type { RequestError } from "@fundusstack/server";

/** `409` `server_status_transition_forbidden`: the server's status does not allow this change. */
export function serverStatusTransitionForbidden(from: string, to: string): RequestError {
  return {
    code: "server_status_transition_forbidden",
    detail: `A server that is ${from} cannot become ${to}.`,
    source: { pointer: "/data/attributes/status" },
  };
}
