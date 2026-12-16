import { FundusError } from "@fundusstack/core";

/** `409` `server_status_transition_forbidden`: the server's status does not allow this change. */
export function serverStatusTransitionForbidden(from: string, to: string): FundusError {
  return new FundusError(
    "server_status_transition_forbidden",
    `A server that is ${from} cannot become ${to}.`,
    { status: 409, details: { source: { pointer: "/data/attributes/status" } } },
  );
}
