import { jsonApiAccept, signalOption } from "@fundusstack/api-client";
import { err } from "@fundusstack/core";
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
      const answer = await jsonApi.answerOf(
        api.GET("/api/mcp-gateway/v1/overview/denials", {
          params: { query: rangeQuery(range) },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      );
      if (!answer.isOk) return answer;
      const { data, error, response } = answer.value;
      if (!response.ok) return err(jsonApi.toError(response, error));
      return toOverview<DenialsOverview>(data, {
        operation: "GET /v1/overview/denials",
        type: "denials-overviews",
        counts: ["calls", "people", "tools", "servers"],
        lists: ["byReason", "byServer", "byTool"],
        parts: ["truncated"],
      });
    },
    usage: async (range, options) => {
      const answer = await jsonApi.answerOf(
        api.GET("/api/mcp-gateway/v1/overview/usage", {
          params: { query: rangeQuery(range) },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      );
      if (!answer.isOk) return answer;
      const { data, error, response } = answer.value;
      if (!response.ok) return err(jsonApi.toError(response, error));
      return toOverview<UsageOverview>(data, {
        operation: "GET /v1/overview/usage",
        type: "usage-overviews",
        counts: ["calls", "people", "denied", "observed", "servers", "virtualServers"],
        lists: ["byServer", "byVirtualServer"],
        parts: ["truncated"],
      });
    },
    pending: async (options) => {
      const answer = await jsonApi.answerOf(
        api.GET("/api/mcp-gateway/v1/overview/pending", {
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      );
      if (!answer.isOk) return answer;
      const { data, error, response } = answer.value;
      if (!response.ok) return err(jsonApi.toError(response, error));
      return toOverview<PendingOverview>(data, {
        operation: "GET /v1/overview/pending",
        type: "pending-overviews",
        parts: ["approvals", "reidentifications"],
      });
    },
    stopped: async (options) => {
      const answer = await jsonApi.answerOf(
        api.GET("/api/mcp-gateway/v1/overview/stopped", {
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      );
      if (!answer.isOk) return answer;
      const { data, error, response } = answer.value;
      if (!response.ok) return err(jsonApi.toError(response, error));
      return toOverview<StoppedOverview>(data, {
        operation: "GET /v1/overview/stopped",
        type: "stopped-overviews",
        parts: ["killSwitches", "blockedServers"],
      });
    },
  };
}
