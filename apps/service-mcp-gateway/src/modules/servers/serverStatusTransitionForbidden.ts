import { FundusError } from "@funduslabs/core";

/** `409` `server_status_transition_forbidden`: the server's status does not allow this change (ADR 0009 §3). */
export function serverStatusTransitionForbidden(from: string, to: string): FundusError {
  return new FundusError(
    "server_status_transition_forbidden",
    `A server that is ${from} cannot become ${to}.`,
    { status: 409, details: { source: { pointer: "/data/attributes/status" } } },
  );
}
