import {
  type IApiError,
  filterQuery,
  jsonApiAccept,
  listQuery,
  type IRequestSettings,
  signalOption,
} from "@fundusstack/platform-sdk/api";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { gatewayError } from "../errors/gatewayError.ts";
import { jsonApi } from "./jsonApi.ts";
import type { IAuditRecord } from "../interfaces/IAuditRecord.ts";
import type { IAuditRecordsResource } from "../interfaces/IAuditRecordsResource.ts";
import type { IExportAuditRecordsArgs } from "../interfaces/IExportAuditRecordsArgs.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import { toAuditRecord } from "./toAuditRecord.ts";
import { requireResourceId } from "./requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/audit-records";

/** The operation of one record, for errors. */
const GET = "GET /v1/audit-records/{id}";

/** The operation of an export, for errors. */
const EXPORT = "GET /v1/audit-records/export";

/**
 * `GET /v1/audit-records/{id}`: one audit record.
 *
 * @param api - The `openapi-fetch` client the request is sent with.
 * @param id - The id of the record.
 * @param options - The signal that cancels the request.
 * @returns The record, or the error of the request.
 */
async function getAuditRecord(
  api: IGatewayApi,
  id: string,
  options: IRequestSettings | undefined,
): Promise<IResult<IAuditRecord, IApiError>> {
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
}

/**
 * `GET /v1/audit-records/export`: the final records of the range as JSON lines.
 *
 * @param api - The `openapi-fetch` client the request is sent with.
 * @param input - The filter, the format and the signal that cancels the request.
 * @returns The body of the export as a stream, or the error of the request.
 */
async function exportAuditRecords(
  api: IGatewayApi,
  input: IExportAuditRecordsArgs,
): Promise<IResult<ReadableStream<Uint8Array>, IApiError>> {
  const filter = filterQuery(input.filter);
  if (!filter.isOk) return filter;
  // `filterQuery` drops a blank `from`, which an export needs.
  const from = filter.value["filter[from]"];
  if (from === undefined)
    return err(
      gatewayError("bad_request", "An export of audit records needs filter.from, the start of its range."),
    );
  const answer = await jsonApi.answerOf(
    api.GET("/api/mcp-gateway/v1/audit-records/export", {
      params: {
        query: {
          ...filter.value,
          "filter[from]": from,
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
}

/**
 * The tenant's audit log (`/v1/audit-records`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `auditRecords` resource of the client.
 */
export function createAuditRecordsResource(api: IGatewayApi): IAuditRecordsResource {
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
    get: (id, options) => getAuditRecord(api, id, options),
    exportRecords: (input) => exportAuditRecords(api, input),
  };
}
