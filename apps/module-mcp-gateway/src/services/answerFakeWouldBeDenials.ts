import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFilterOf } from "./fakeFilterOf.ts";
import { fakeResource } from "./fakeResource.ts";

/**
 * `GET /v1/would-be-denials` of the last seven days, narrowed to `filter[server]`.
 * @param state The fake gateway's state.
 * @param query The request's query.
 * @returns The answer.
 */
export function answerFakeWouldBeDenials(state: IFakeGatewayState, query: URLSearchParams): Response {
  const serverIds = fakeFilterOf(query, "server");
  const { groups, ...totals } = state.fixtures.wouldBeDenials;
  const kept = groups.filter((group) => serverIds === undefined || serverIds.includes(group.serverId));
  const narrowed =
    serverIds === undefined
      ? totals
      : { ...totals, calls: kept.reduce((sum, group) => sum + group.calls, 0), tools: kept.length };
  const to = new Date();
  const from = new Date(to.getTime() - 7 * 24 * 60 * 60 * 1000);
  return fakeDocument({
    data: kept.map(({ serverId, toolId, ...group }) => ({
      ...(fakeResource("would-be-denials", group) as object),
      relationships: {
        server: { data: { type: "servers", id: serverId } },
        tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
      },
    })),
    links: { next: null, prev: null },
    meta: { ...narrowed, from: from.toISOString(), to: to.toISOString() },
  });
}
