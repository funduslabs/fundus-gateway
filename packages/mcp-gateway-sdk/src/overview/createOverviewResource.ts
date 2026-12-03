import { jsonApiAccept, signalOption } from "@funduslabs/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { OverviewRange } from "../interfaces/OverviewRange.ts";
import type { OverviewResource } from "../interfaces/OverviewResource.ts";
import type {
  DenialsOverview,
  PendingOverview,
  StoppedOverview,
  UsageOverview,
} from "../interfaces/Overviews.ts";
import { toOverview } from "./toOverview.ts";

/** The query of a time range. */
function rangeQuery(range: OverviewRange | undefined) {
  return {
    ...(range?.from === undefined ? {} : { "filter[from]": range.from }),
    ...(range?.to === undefined ? {} : { "filter[to]": range.to }),
  };
}

/** The aggregates of the console's overview, one per question card. */
export function createOverviewResource(api: GatewayApi): OverviewResource {
  return {
    denials: async (range, options) => {
      const { data, error, response } = await jsonApi.answerOf(
        api.GET("/v1/overview/denials", {
          params: { query: rangeQuery(range) },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
      return toOverview<DenialsOverview>(data, {
        operation: "GET /v1/overview/denials",
        type: "denials-overviews",
        members: ["from", "to", "calls", "people", "tools", "servers", "truncated"],
        lists: ["byReason", "byServer", "byTool"],
      });
    },
    usage: async (range, options) => {
      const { data, error, response } = await jsonApi.answerOf(
        api.GET("/v1/overview/usage", {
          params: { query: rangeQuery(range) },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
      return toOverview<UsageOverview>(data, {
        operation: "GET /v1/overview/usage",
        type: "usage-overviews",
        members: [
          "from",
          "to",
          "calls",
          "people",
          "denied",
          "observed",
          "servers",
          "virtualServers",
          "truncated",
        ],
        lists: ["byServer", "byVirtualServer"],
      });
    },
    pending: async (options) => {
      const { data, error, response } = await jsonApi.answerOf(
        api.GET("/v1/overview/pending", { headers: jsonApiAccept, ...signalOption(options?.signal) }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
      return toOverview<PendingOverview>(data, {
        operation: "GET /v1/overview/pending",
        type: "pending-overviews",
        members: ["approvals", "reidentifications"],
      });
    },
    stopped: async (options) => {
      const { data, error, response } = await jsonApi.answerOf(
        api.GET("/v1/overview/stopped", { headers: jsonApiAccept, ...signalOption(options?.signal) }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
      return toOverview<StoppedOverview>(data, {
        operation: "GET /v1/overview/stopped",
        type: "stopped-overviews",
        members: ["killSwitches", "blockedServers"],
      });
    },
  };
}
