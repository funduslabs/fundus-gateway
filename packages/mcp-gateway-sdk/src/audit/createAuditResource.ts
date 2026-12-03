import { jsonApiAccept, signalOption } from "@funduslabs/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { AuditResource } from "../interfaces/AuditResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import { toWouldBeDenialsSummary } from "./toWouldBeDenialsSummary.ts";

/** The operation of the would-be denials, for errors. */
const WOULD_BE_DENIALS = "GET /v1/would-be-denials";

/** The pseudonymised audit log of the caller's tenant. */
export function createAuditResource(api: GatewayApi): AuditResource {
  return {
    wouldBeDenials: async (filter, options) => {
      const { data, error, response } = await jsonApi.answerOf(
        api.GET("/v1/would-be-denials", {
          params: {
            query: {
              ...(filter?.from === undefined ? {} : { "filter[from]": filter.from }),
              ...(filter?.to === undefined ? {} : { "filter[to]": filter.to }),
              ...(filter?.serverIds === undefined ? {} : { "filter[server]": filter.serverIds.join(",") }),
              ...(filter?.groupBy === undefined ? {} : { groupBy: filter.groupBy }),
            },
          },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
      return toWouldBeDenialsSummary(data, WOULD_BE_DENIALS);
    },
  };
}
