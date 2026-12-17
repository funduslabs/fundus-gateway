import { filterQuery, jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { err, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { AuditRecordsResource } from "../interfaces/AuditRecordsResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import { toAuditRecord } from "./toAuditRecord.ts";
import { requireResourceId } from "../http/requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/audit-records";

/** The operation of one record, for errors. */
const GET = "GET /v1/audit-records/{id}";

/** The operation of an export, for errors. */
const EXPORT = "GET /v1/audit-records/export";

/** The tenant's audit log (`/v1/audit-records`). */
export function createAuditRecordsResource(api: GatewayApi): AuditRecordsResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/audit-records", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toAuditRecord(value, LIST),
      );
    }),
    get: async (id, options) => {
      const checkedId = requireResourceId(id, "an audit record");
      if (!checkedId.isOk) return checkedId;
      return jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/audit-records/{id}", {
            params: { path: { id: checkedId.value } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        GET,
        (value) => toAuditRecord(value, GET),
      );
    },
    exportRecords: async (input) => {
      const filter = filterQuery(input.filter);
      if (!filter.isOk) return filter;
      const answer = await jsonApi.answerOf(
        api.GET("/api/mcp-gateway/v1/audit-records/export", {
          params: {
            query: {
              ...(filter.value as { "filter[from]": string }),
              ...(input.format === undefined ? {} : { format: input.format }),
            },
          },
          headers: { accept: "application/x-ndjson" },
          parseAs: "stream",
          ...signalOption(input.signal),
        }),
      );
      if (!answer.isOk) return answer;
      const { error, response } = answer.value;
      if (!response.ok) return err(jsonApi.toError(response, error));
      if (response.body === null) return err(jsonApi.malformedAnswer(EXPORT));
      return ok(response.body);
    },
  };
}
