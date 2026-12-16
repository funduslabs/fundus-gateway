import { jsonApiAccept, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { AuditResource } from "../interfaces/AuditResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { WouldBeDenialsSummary } from "../interfaces/WouldBeDenialsSummary.ts";
import { toWouldBeDenialsSummary } from "./toWouldBeDenialsSummary.ts";

/** The operation of the would-be denials, for errors. */
const WOULD_BE_DENIALS = "GET /v1/would-be-denials";

/** The pseudonymised audit log of the caller's tenant. */
export function createAuditResource(api: GatewayApi): AuditResource {
  return {
    wouldBeDenials: async (filter, options) => {
      const query = {
        ...(filter?.from === undefined ? {} : { "filter[from]": filter.from }),
        ...(filter?.to === undefined ? {} : { "filter[to]": filter.to }),
        ...(filter?.serverIds === undefined ? {} : { "filter[server]": filter.serverIds.join(",") }),
        ...(filter?.groupBy === undefined ? {} : { groupBy: filter.groupBy }),
      };
      // The first page fixes the range; the next pages are read for the same one.
      const pages: WouldBeDenialsSummary[] = [];
      let after: string | undefined;
      do {
        const { data, error, response } = await jsonApi.answerOf(
          api.GET("/api/mcp-gateway/v1/would-be-denials", {
            params: {
              query: {
                ...query,
                ...(pages[0] === undefined
                  ? {}
                  : { "filter[from]": pages[0].from, "filter[to]": pages[0].to }),
                "page[size]": 200,
                ...(after === undefined ? {} : { "page[after]": after }),
              },
            },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        );
        if (!response.ok) throw jsonApi.toError(response, error);
        pages.push(toWouldBeDenialsSummary(data, WOULD_BE_DENIALS));
        const next = jsonApi.nextCursor(
          (data as { links?: { next?: string | null } }).links?.next,
          WOULD_BE_DENIALS,
        );
        if (next !== undefined && next === after) throw jsonApi.malformedAnswer(WOULD_BE_DENIALS);
        after = next;
      } while (after !== undefined);
      const [first, ...rest] = pages;
      if (first === undefined) throw jsonApi.malformedAnswer(WOULD_BE_DENIALS);
      return { ...first, groups: [...first.groups, ...rest.flatMap((page) => page.groups)] };
    },
  };
}
