import { filterQuery, jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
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
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/audit-records", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toAuditRecord(value, LIST),
      ),
    ),
    get: (id, options) =>
      jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/audit-records/{id}", {
            params: { path: { id: requireResourceId(id, "an audit record") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        GET,
        (value) => toAuditRecord(value, GET),
      ),
    exportRecords: async (input) => {
      const { error, response } = await api.GET("/api/mcp-gateway/v1/audit-records/export", {
        params: {
          query: {
            ...(filterQuery(input.filter) as { "filter[from]": string }),
            ...(input.format === undefined ? {} : { format: input.format }),
          },
        },
        headers: { accept: "application/x-ndjson" },
        parseAs: "stream",
        ...signalOption(input.signal),
      });
      if (!response.ok) throw jsonApi.toError(response, error);
      if (response.body === null) throw jsonApi.malformedAnswer(EXPORT);
      return response.body;
    },
  };
}
