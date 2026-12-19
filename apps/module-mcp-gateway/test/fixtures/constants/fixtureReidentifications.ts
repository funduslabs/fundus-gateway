import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { fixtureId } from "../services/fixtureId.ts";
import { minutesAgo } from "../services/minutesAgo.ts";
import { pseudonyms } from "./pseudonyms.ts";
import { testPrincipalId } from "./testPrincipalId.ts";

/** A re-identification as the gateway answers it. */
function reidentification(
  number: number,
  pseudonym: string,
  requester: string,
  auditRecordIds: readonly string[],
  status: IReidentification["status"],
  decision: IReidentification["decision"],
): IReidentification {
  const created = minutesAgo(60 * number);
  return {
    id: fixtureId("rid", number),
    status,
    closeReason: null,
    pseudonym,
    reason: "Incident INC-4711: tickets were read outside working hours.",
    requester: { type: "user", id: requester },
    decision,
    createdAt: created,
    approvedAt: decision?.outcome === "approved" ? decision.decidedAt : null,
    revealedAt: null,
    closedAt: status === "rejected" ? (decision?.decidedAt ?? null) : null,
    expiresAt:
      status === "requested" || status === "approved"
        ? new Date(Date.parse(created) + 7 * 24 * 60 * 60 * 1000).toISOString()
        : null,
    auditRecordIds,
  };
}

/**
 * Four re-identifications: Chris asks about the first pseudonym (the test
 * user may decide), the test user's request about the second was approved
 * (they may reveal it), one about the third was rejected, and one about
 * the third was approved but not revealed in time.
 */
export const fixtureReidentifications: IReidentification[] = [
  reidentification(
    1,
    pseudonyms[0],
    fixtureId("usr", 7),
    [fixtureId("aud", 1), fixtureId("aud", 3)],
    "requested",
    null,
  ),
  reidentification(2, pseudonyms[1], testPrincipalId, [fixtureId("aud", 2)], "approved", {
    approver: { type: "user", id: fixtureId("usr", 1) },
    outcome: "approved",
    comment: "Needed for the incident; scope is one call.",
    decidedAt: minutesAgo(30),
  }),
  reidentification(3, pseudonyms[2], testPrincipalId, [fixtureId("aud", 4)], "rejected", {
    approver: { type: "user", id: fixtureId("usr", 1) },
    outcome: "rejected",
    comment: "A stopped call needs no identity.",
    decidedAt: minutesAgo(100),
  }),
  {
    ...reidentification(4, pseudonyms[2], testPrincipalId, [fixtureId("aud", 4)], "approved", {
      approver: { type: "user", id: fixtureId("usr", 1) },
      outcome: "approved",
      comment: "Approved for the incident.",
      decidedAt: minutesAgo(200),
    }),
    // The reveal window passed; the sweeper has not closed it yet.
    expiresAt: minutesAgo(10),
  },
];
