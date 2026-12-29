import { jsonApiAccept, signalOption } from "@fundusstack/platform-sdk/api";
import { err } from "@fundusstack/platform-sdk/core";
import type { IAuditResource } from "../interfaces/IAuditResource.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import { jsonApi } from "./jsonApi.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { toToolCallTotals } from "./toToolCallTotals.ts";

/**
 * `countToolCalls` of the audit log: `POST /v1/gateways/{id}/count-tool-calls`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that counts the tool calls of a day.
 */
export function countToolCallsOf(api: IGatewayApi): IAuditResource["countToolCalls"] {
  return async (args, options) => {
    const gatewayId = requireResourceId(args.gatewayId, "a gateway");
    if (!gatewayId.isOk) return gatewayId;
    const answer = await jsonApi.answerOf(
      api.POST("/api/gateway/v1/gateways/{id}/count-tool-calls", {
        params: { path: { id: gatewayId.value } },
        headers: { ...jsonApiAccept, "content-type": "application/vnd.api+json" },
        body: {
          data: {
            type: "tool-call-totals",
            attributes: { date: args.date, userIds: [...args.userIds] },
          },
        },
        ...signalOption(options?.signal),
      }),
    );
    if (!answer.isOk) return answer;
    const { data, error, response } = answer.value;
    if (!response.ok) return err(jsonApi.toError(response, error));
    return toToolCallTotals(data?.data);
  };
}
