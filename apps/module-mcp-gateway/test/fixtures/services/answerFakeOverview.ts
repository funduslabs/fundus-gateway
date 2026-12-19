import type { IPendingOverview } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDenialsOverview } from "./fakeDenialsOverview.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNow } from "./fakeNow.ts";
import { fakeOverviewResource } from "./fakeOverviewResource.ts";
import { fakeStoppedOverview } from "./fakeStoppedOverview.ts";
import { fakeUsageOverview } from "./fakeUsageOverview.ts";

/** The range of an overview: `filter[from]` and `filter[to]`, by default the seven days before now. */
function overviewRangeOf(query: URLSearchParams) {
  const to = new Date(query.get("filter[to]") ?? fakeNow()).toISOString();
  const from = new Date(query.get("filter[from]") ?? Date.parse(to) - 7 * 24 * 60 * 60 * 1000).toISOString();
  return { from, to };
}

/** Open requests of one kind and the oldest of them, as the overview counts them. */
function pendingOf(createdAts: readonly string[]) {
  return { count: createdAts.length, oldestCreatedAt: createdAts.toSorted()[0] ?? null };
}

/** `GET /v1/overview/pending`: the open approval requests and others' re-identifications. */
function pendingOverview(state: IFakeGatewayState): Response {
  const open = [...state.approvals.values()].filter((approval) => approval.status === "pending");
  return fakeDocument({
    data: fakeOverviewResource<IPendingOverview>("pending-overviews", {
      approvals: {
        servers: pendingOf(
          open.filter((approval) => approval.subjectType === "servers").map((approval) => approval.createdAt),
        ),
        tools: pendingOf(
          open.filter((approval) => approval.subjectType === "tools").map((approval) => approval.createdAt),
        ),
      },
      // Requests of others only: the requester never decides their own.
      reidentifications: pendingOf(
        [...state.reidentifications.values()]
          .filter((request) => request.status === "requested" && request.requester.id !== state.caller)
          .map((request) => request.createdAt),
      ),
    }),
  });
}

/**
 * The answers below `/v1/overview`, counted from the fixtures' audit records and state.
 * @param state The fake gateway's state.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export function answerFakeOverview(state: IFakeGatewayState, path: string, query: URLSearchParams): Response {
  if (path === "/denials" || path === "/usage") {
    const range = overviewRangeOf(query);
    const inRange = state.auditRecords.filter(
      (record) => record.startedAt >= range.from && record.startedAt < range.to,
    );
    return path === "/denials"
      ? fakeDenialsOverview(state, inRange, range)
      : fakeUsageOverview(state, inRange, range);
  }
  if (path === "/pending") return pendingOverview(state);
  if (path === "/stopped") return fakeStoppedOverview(state);
  return fakeFailure(404, "not_found");
}
