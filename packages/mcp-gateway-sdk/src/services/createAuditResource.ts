import { type ApiError, jsonApiAccept, signalOption } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "./jsonApi.ts";
import type { IAuditResource } from "../interfaces/IAuditResource.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IWouldBeDenialsFilter } from "../interfaces/IWouldBeDenialsFilter.ts";
import type { IWouldBeDenialsSummary } from "../interfaces/IWouldBeDenialsSummary.ts";
import { toWouldBeDenialsSummary } from "./toWouldBeDenialsSummary.ts";

/** The operation of the would-be denials, for errors. */
const WOULD_BE_DENIALS = "GET /v1/would-be-denials";

/**
 * The pseudonymised audit log of the caller's tenant.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `audit` resource of the client.
 */
export function createAuditResource(api: IGatewayApi): IAuditResource {
  /** One page of the would-be denials and the cursor of the next; `range` is the one the first page fixed. */
  const readPage = async (
    filter: IWouldBeDenialsFilter | undefined,
    range: IWouldBeDenialsSummary | undefined,
    after: string | undefined,
    signal: AbortSignal | undefined,
  ): Promise<IResult<{ summary: IWouldBeDenialsSummary; next: string | undefined }, ApiError>> => {
    const answer = await jsonApi.answerOf(
      api.GET("/api/mcp-gateway/v1/would-be-denials", {
        params: {
          query: {
            ...(filter?.from === undefined ? {} : { "filter[from]": filter.from }),
            ...(filter?.to === undefined ? {} : { "filter[to]": filter.to }),
            ...(filter?.serverIds === undefined ? {} : { "filter[server]": filter.serverIds.join(",") }),
            ...(filter?.groupBy === undefined ? {} : { groupBy: filter.groupBy }),
            ...(range === undefined ? {} : { "filter[from]": range.from, "filter[to]": range.to }),
            "page[size]": 200,
            ...(after === undefined ? {} : { "page[after]": after }),
          },
        },
        headers: jsonApiAccept,
        ...signalOption(signal),
      }),
    );
    if (!answer.isOk) return answer;
    const { data, error, response } = answer.value;
    if (!response.ok) return err(jsonApi.toError(response, error));
    const summary = toWouldBeDenialsSummary(data, WOULD_BE_DENIALS);
    if (!summary.isOk) return summary;
    const next = jsonApi.nextCursor(data?.links?.next, WOULD_BE_DENIALS);
    if (!next.isOk) return next;
    if (next.value !== undefined && next.value === after)
      return err(jsonApi.malformedAnswer(WOULD_BE_DENIALS));
    return ok({ summary: summary.value, next: next.value });
  };
  return {
    wouldBeDenials: async (filter, options) => {
      // The first page fixes the range; the next pages are read for the same one.
      const first = await readPage(filter, undefined, undefined, options?.signal);
      if (!first.isOk) return first;
      const groups = [...first.value.summary.groups];
      let after = first.value.next;
      while (after !== undefined) {
        const page = await readPage(filter, first.value.summary, after, options?.signal);
        if (!page.isOk) return page;
        groups.push(...page.value.summary.groups);
        after = page.value.next;
      }
      return ok({ ...first.value.summary, groups });
    },
  };
}
