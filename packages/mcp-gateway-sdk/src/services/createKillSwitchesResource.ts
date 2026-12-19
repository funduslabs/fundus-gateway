import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IKillSwitchesCreateData } from "../interfaces/IKillSwitchesCreateData.ts";
import type { IKillSwitchesResource } from "../interfaces/IKillSwitchesResource.ts";
import { readVersionedKillSwitch } from "./readVersionedKillSwitch.ts";
import { toKillSwitch } from "./toKillSwitch.ts";
import { requireResourceId } from "./requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/kill-switches";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * The kill switches of the caller's tenant (`/v1/kill-switches`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `killSwitches` resource of the client.
 */
export function createKillSwitchesResource(api: IGatewayApi): IKillSwitchesResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/kill-switches", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toKillSwitch(value, LIST),
      );
    }),
    create: async (trigger, options) => {
      const send = (data: IKillSwitchesCreateData) =>
        readVersionedKillSwitch(
          () =>
            api.POST("/api/mcp-gateway/v1/kill-switches", {
              headers: {
                ...JSON_API_WRITE,
                ...(options?.idempotencyKey === undefined
                  ? {}
                  : { "Idempotency-Key": options.idempotencyKey }),
              },
              body: { data },
              ...signalOption(options?.signal),
            }),
          "POST /v1/kill-switches",
        );
      if (trigger.person !== undefined) {
        return send({
          type: "kill-switches",
          attributes: { scope: "person", reason: trigger.reason, person: trigger.person },
        });
      }
      if (trigger.toolId !== undefined) {
        const toolId = requireResourceId(trigger.toolId, "a tool");
        if (!toolId.isOk) return toolId;
        return send({
          type: "kill-switches",
          attributes: { scope: "tool", reason: trigger.reason },
          relationships: { tool: { data: { type: "tools", id: toolId.value } } },
        });
      }
      const serverId = requireResourceId(trigger.serverId, "a server");
      if (!serverId.isOk) return serverId;
      return send({
        type: "kill-switches",
        attributes: { scope: "server", reason: trigger.reason },
        relationships: { server: { data: { type: "servers", id: serverId.value } } },
      });
    },
    get: async (id, options) => {
      const checkedId = requireResourceId(id, "a kill switch");
      if (!checkedId.isOk) return checkedId;
      return readVersionedKillSwitch(
        () =>
          api.GET("/api/mcp-gateway/v1/kill-switches/{id}", {
            params: { path: { id: checkedId.value } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/kill-switches/{id}",
      );
    },
    release: async (id, reason, options) => {
      const checkedId = requireResourceId(id, "a kill switch");
      if (!checkedId.isOk) return checkedId;
      return readVersionedKillSwitch(
        () =>
          api.POST("/api/mcp-gateway/v1/kill-switches/{id}/release", {
            params: { path: { id: checkedId.value } },
            headers: JSON_API_WRITE,
            body: { meta: { reason } },
            ...signalOption(options?.signal),
          }),
        "POST /v1/kill-switches/{id}/release",
      );
    },
  };
}
