import { type IApiError, jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { countToolCallsOf } from "./countToolCallsOf.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IAuditResource } from "../interfaces/IAuditResource.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IReadWouldBeDenialsPageArgs } from "../interfaces/IReadWouldBeDenialsPageArgs.ts";
import type { IWouldBeDenialsFilter } from "../interfaces/IWouldBeDenialsFilter.ts";
import type { IWouldBeDenialsQuery } from "../interfaces/IWouldBeDenialsQuery.ts";
import type { IWouldBeDenialsSummary } from "../interfaces/IWouldBeDenialsSummary.ts";
import { toWouldBeDenialsSummary } from "./toWouldBeDenialsSummary.ts";

/** The operation of the would-be denials, for errors. */
const WOULD_BE_DENIALS = "GET /v1/would-be-denials";

/**
 * The query parameters of the caller's filter of the would-be denials.
 *
 * @param filter - The filter of the caller.
 * @returns The `filter[…]` and `groupBy` parameters of the set fields.
 */
function filterParametersOf(filter: IWouldBeDenialsFilter | undefined): IWouldBeDenialsQuery {
  if (filter === undefined) return {};
  return {
    ...(filter.from === undefined ? {} : { "filter[from]": filter.from }),
    ...(filter.to === undefined ? {} : { "filter[to]": filter.to }),
    ...(filter.serverIds === undefined ? {} : { "filter[server]": filter.serverIds.join(",") }),
    ...(filter.groupBy === undefined ? {} : { groupBy: filter.groupBy }),
  };
}

/**
 * The query parameters of one page of the would-be denials.
 *
 * @param args - The filter, the range the first page fixed and the cursor of the page.
 * @returns The query: the filter, the fixed range over it, the page size and the cursor.
 */
function wouldBeDenialsQueryOf(args: IReadWouldBeDenialsPageArgs): IWouldBeDenialsQuery {
  const { range, after } = args;
  return {
    ...filterParametersOf(args.filter),
    ...(range === undefined ? {} : { "filter[from]": range.from, "filter[to]": range.to }),
    "page[size]": 200,
    ...(after === undefined ? {} : { "page[after]": after }),
  };
}

/**
 * One page of the would-be denials and the cursor of the next; `range` is the one the first page fixed.
 *
 * @param args - The client, the filter, the fixed range, the cursor and the signal.
 * @returns The summary of the page and the cursor of the next, or the error of the request.
 */
async function readWouldBeDenialsPage(
  args: IReadWouldBeDenialsPageArgs,
): Promise<IResult<{ summary: IWouldBeDenialsSummary; next: string | undefined }, IApiError>> {
  const { api, after } = args;
  const answer = await jsonApi.answerOf(
    api.GET("/api/gateway/v1/would-be-denials", {
      params: { query: wouldBeDenialsQueryOf(args) },
      headers: jsonApiAccept,
      ...signalOption(args.signal),
    }),
  );
  if (!answer.isOk) return answer;
  const { data, error, response } = answer.value;
  if (!response.ok) return err(jsonApi.toError(response, error));
  const summary = toWouldBeDenialsSummary(data, WOULD_BE_DENIALS);
  if (!summary.isOk) return summary;
  const next = jsonApi.nextCursor(data?.links?.next, WOULD_BE_DENIALS);
  if (!next.isOk) return next;
  if (next.value !== undefined && next.value === after) return err(jsonApi.malformedAnswer(WOULD_BE_DENIALS));
  return ok({ summary: summary.value, next: next.value });
}

/**
 * The pseudonymised audit log of the caller's tenant.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `audit` resource of the client.
 */
export function createAuditResource(api: IGatewayApi): IAuditResource {
  return {
    countToolCalls: countToolCallsOf(api),
    wouldBeDenials: async (filter, options) => {
      const signal = options?.signal;
      // The first page fixes the range; the next pages are read for the same one.
      const first = await readWouldBeDenialsPage({ api, filter, range: undefined, after: undefined, signal });
      if (!first.isOk) return first;
      const range = first.value.summary;
      const groups = [...range.groups];
      let after = first.value.next;
      while (after !== undefined) {
        const page = await readWouldBeDenialsPage({ api, filter, range, after, signal });
        if (!page.isOk) return page;
        groups.push(...page.value.summary.groups);
        after = page.value.next;
      }
      return ok({ ...range, groups });
    },
  };
}
