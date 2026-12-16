import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { KillSwitchesResource } from "../interfaces/KillSwitchesResource.ts";
import { readVersionedKillSwitch } from "./readVersionedKillSwitch.ts";
import { toKillSwitch } from "./toKillSwitch.ts";
import { requireResourceId } from "../http/requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/kill-switches";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The kill switches of the caller's tenant (`/v1/kill-switches`). */
export function createKillSwitchesResource(api: GatewayApi): KillSwitchesResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/kill-switches", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toKillSwitch(value, LIST),
      ),
    ),
    create: async (trigger, options) => {
      const data =
        trigger.person !== undefined
          ? {
              type: "kill-switches" as const,
              attributes: { scope: "person" as const, reason: trigger.reason, person: trigger.person },
            }
          : trigger.toolId !== undefined
            ? {
                type: "kill-switches" as const,
                attributes: { scope: "tool" as const, reason: trigger.reason },
                relationships: {
                  tool: {
                    data: { type: "tools" as const, id: requireResourceId(trigger.toolId, "a tool") },
                  },
                },
              }
            : {
                type: "kill-switches" as const,
                attributes: { scope: "server" as const, reason: trigger.reason },
                relationships: {
                  server: {
                    data: {
                      type: "servers" as const,
                      id: requireResourceId(trigger.serverId, "a server"),
                    },
                  },
                },
              };
      return readVersionedKillSwitch(
        () =>
          api.POST("/api/mcp-gateway/v1/kill-switches", {
            headers: {
              ...JSON_API_WRITE,
              ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
            },
            body: { data },
            ...signalOption(options?.signal),
          }),
        "POST /v1/kill-switches",
      );
    },
    get: (id, options) =>
      readVersionedKillSwitch(
        () =>
          api.GET("/api/mcp-gateway/v1/kill-switches/{id}", {
            params: { path: { id: requireResourceId(id, "a kill switch") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/kill-switches/{id}",
      ),
    release: (id, reason, options) =>
      readVersionedKillSwitch(
        () =>
          api.POST("/api/mcp-gateway/v1/kill-switches/{id}/release", {
            params: { path: { id: requireResourceId(id, "a kill switch") } },
            headers: JSON_API_WRITE,
            body: { meta: { reason } },
            ...signalOption(options?.signal),
          }),
        "POST /v1/kill-switches/{id}/release",
      ),
  };
}
