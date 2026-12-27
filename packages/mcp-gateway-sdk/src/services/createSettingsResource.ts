import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { err, ok } from "@fundusstack/platform-sdk/core";
import { z } from "zod";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { ISettingsResource } from "../interfaces/ISettingsResource.ts";
import { jsonApi } from "./jsonApi.ts";
import { readVersionedSettings } from "./readVersionedSettings.ts";
import { toSettingChange } from "./toSettingChange.ts";

/** The operation that reads the settings, for errors. */
const GET = "GET /v1/settings";

/** The operation of the list of changes, for errors. */
const LIST = "GET /v1/setting-changes";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The document of the settings as far as `meta` goes. */
const metaSchema = z.object({
  meta: z.object({ serverApprovers: z.enum(["none", "one", "several", "unknown"]) }),
});

/**
 * `get` of the settings: `GET /v1/settings`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads the settings with their version.
 */
function settingsGetOf(api: IGatewayApi): ISettingsResource["get"] {
  return async (options) => {
    let document: unknown;
    const settings = await readVersionedSettings(async () => {
      const answer = await api.GET("/api/mcp-gateway/v1/settings", {
        headers: jsonApiAccept,
        ...signalOption(options?.signal),
      });
      document = answer.data;
      return answer;
    }, GET);
    if (!settings.isOk) return settings;
    const parsed = metaSchema.safeParse(document);
    if (!parsed.success) return err(jsonApi.malformedAnswer(GET));
    return ok({ ...settings.value, serverApprovers: parsed.data.meta.serverApprovers });
  };
}

/**
 * `update` of the settings: `PATCH /v1/settings`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that changes the settings.
 */
function settingsUpdateOf(api: IGatewayApi): ISettingsResource["update"] {
  return async (id, changes, options) =>
    readVersionedSettings(
      () =>
        api.PATCH("/api/mcp-gateway/v1/settings", {
          params: { header: { "If-Match": options.ifMatch } },
          headers: JSON_API_WRITE,
          body: { data: { type: "settings", id, attributes: { ...changes } } },
          ...signalOption(options.signal),
        }),
      "PATCH /v1/settings",
    );
}

/**
 * The settings of the tenant's gateway (`/v1/settings`) and their changes (`/v1/setting-changes`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `settings` resource of the client.
 */
export function createSettingsResource(api: IGatewayApi): ISettingsResource {
  return {
    get: settingsGetOf(api),
    update: settingsUpdateOf(api),
    changes: jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/setting-changes", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toSettingChange(value, LIST),
      );
    }),
  };
}
