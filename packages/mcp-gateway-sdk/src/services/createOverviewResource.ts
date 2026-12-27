import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import { err } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IOverviewRange } from "../interfaces/IOverviewRange.ts";
import type { IOverviewResource } from "../interfaces/IOverviewResource.ts";
import type { IDenialsOverview } from "../interfaces/IDenialsOverview.ts";
import type { IPendingOverview } from "../interfaces/IPendingOverview.ts";
import type { IStoppedOverview } from "../interfaces/IStoppedOverview.ts";
import type { IUsageOverview } from "../interfaces/IUsageOverview.ts";
import { toOverview } from "./toOverview.ts";

/** The query of a time range. */
function rangeQuery(range: IOverviewRange | undefined) {
  return {
    ...(range?.from === undefined ? {} : { "filter[from]": range.from }),
    ...(range?.to === undefined ? {} : { "filter[to]": range.to }),
  };
}

/**
 * `denials` of the overview: `GET /v1/overview/denials`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads the denials of a time range.
 */
function overviewDenialsOf(api: IGatewayApi): IOverviewResource["denials"] {
  return async (range, options) => {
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
    return toOverview<IDenialsOverview>(data, {
      operation: "GET /v1/overview/denials",
      type: "denials-overviews",
      counts: ["calls", "people", "tools", "servers"],
      lists: ["byReason", "byServer", "byTool"],
      flags: ["hasMoreServers", "hasMoreTools"],
    });
  };
}

/**
 * `usage` of the overview: `GET /v1/overview/usage`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads the usage of a time range.
 */
function overviewUsageOf(api: IGatewayApi): IOverviewResource["usage"] {
  return async (range, options) => {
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
    return toOverview<IUsageOverview>(data, {
      operation: "GET /v1/overview/usage",
      type: "usage-overviews",
      counts: ["calls", "people", "denied", "observed", "servers", "virtualServers"],
      lists: ["byServer", "byVirtualServer"],
      flags: ["hasMoreServers", "hasMoreVirtualServers"],
    });
  };
}

/**
 * `pending` of the overview: `GET /v1/overview/pending`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads what waits for a decision.
 */
function overviewPendingOf(api: IGatewayApi): IOverviewResource["pending"] {
  return async (options) => {
    const answer = await jsonApi.answerOf(
      api.GET("/api/mcp-gateway/v1/overview/pending", {
        headers: jsonApiAccept,
        ...signalOption(options?.signal),
      }),
    );
    if (!answer.isOk) return answer;
    const { data, error, response } = answer.value;
    if (!response.ok) return err(jsonApi.toError(response, error));
    return toOverview<IPendingOverview>(data, {
      operation: "GET /v1/overview/pending",
      type: "pending-overviews",
      parts: ["approvals", "reidentifications"],
    });
  };
}

/**
 * `stopped` of the overview: `GET /v1/overview/stopped`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads what is stopped.
 */
function overviewStoppedOf(api: IGatewayApi): IOverviewResource["stopped"] {
  return async (options) => {
    const answer = await jsonApi.answerOf(
      api.GET("/api/mcp-gateway/v1/overview/stopped", {
        headers: jsonApiAccept,
        ...signalOption(options?.signal),
      }),
    );
    if (!answer.isOk) return answer;
    const { data, error, response } = answer.value;
    if (!response.ok) return err(jsonApi.toError(response, error));
    return toOverview<IStoppedOverview>(data, {
      operation: "GET /v1/overview/stopped",
      type: "stopped-overviews",
      parts: ["killSwitches", "blockedServers"],
    });
  };
}

/**
 * The aggregates of the console's overview, one per question card.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `overview` resource of the client.
 */
export function createOverviewResource(api: IGatewayApi): IOverviewResource {
  return {
    denials: overviewDenialsOf(api),
    usage: overviewUsageOf(api),
    pending: overviewPendingOf(api),
    stopped: overviewStoppedOf(api),
  };
}
