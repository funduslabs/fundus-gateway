import { type IApiError, jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IKillSwitchesCreateData } from "../interfaces/IKillSwitchesCreateData.ts";
import type { IKillSwitchesResource } from "../interfaces/IKillSwitchesResource.ts";
import type { IKillSwitchTrigger } from "../interfaces/IKillSwitchTrigger.ts";
import { readVersionedKillSwitch } from "./readVersionedKillSwitch.ts";
import { toKillSwitch } from "./toKillSwitch.ts";
import { requireResourceId } from "./requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/kill-switches";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * The resource object that triggers a kill switch on the target of `trigger`.
 *
 * @param trigger - The reason and exactly one target, a server, a tool or a person.
 * @returns The resource object, or the error of an id that is not one.
 */
function killSwitchDataOf(trigger: IKillSwitchTrigger): IResult<IKillSwitchesCreateData, IApiError> {
  if (trigger.person !== undefined) {
    return ok({
      type: "kill-switches",
      attributes: { scope: "person", reason: trigger.reason, person: trigger.person },
    });
  }
  if (trigger.toolId !== undefined) {
    const toolId = requireResourceId(trigger.toolId, "a tool");
    if (!toolId.isOk) return toolId;
    return ok({
      type: "kill-switches",
      attributes: { scope: "tool", reason: trigger.reason },
      relationships: { tool: { data: { type: "tools", id: toolId.value } } },
    });
  }
  const serverId = requireResourceId(trigger.serverId, "a server");
  if (!serverId.isOk) return serverId;
  return ok({
    type: "kill-switches",
    attributes: { scope: "server", reason: trigger.reason },
    relationships: { server: { data: { type: "servers", id: serverId.value } } },
  });
}

/**
 * `create` of the kill switches: `POST /v1/kill-switches`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that triggers a kill switch.
 */
function killSwitchCreateOf(api: IGatewayApi): IKillSwitchesResource["create"] {
  return async (trigger, options) => {
    const data = killSwitchDataOf(trigger);
    if (!data.isOk) return data;
    return readVersionedKillSwitch(
      () =>
        api.POST("/api/mcp-gateway/v1/kill-switches", {
          headers: {
            ...JSON_API_WRITE,
            ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
          },
          body: { data: data.value },
          ...signalOption(options?.signal),
        }),
      "POST /v1/kill-switches",
    );
  };
}

/**
 * `get` of the kill switches: `GET /v1/kill-switches/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads one kill switch with its version.
 */
function killSwitchGetOf(api: IGatewayApi): IKillSwitchesResource["get"] {
  return async (id, options) => {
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
  };
}

/**
 * `release` of the kill switches: `POST /v1/kill-switches/{id}/release`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that releases one kill switch with a reason.
 */
function killSwitchReleaseOf(api: IGatewayApi): IKillSwitchesResource["release"] {
  return async (id, reason, options) => {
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
  };
}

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
    create: killSwitchCreateOf(api),
    get: killSwitchGetOf(api),
    release: killSwitchReleaseOf(api),
  };
}
