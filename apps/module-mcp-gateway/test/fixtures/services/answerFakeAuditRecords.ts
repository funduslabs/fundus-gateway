import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeGatewayApiPath as API } from "../constants/fakeGatewayApiPath.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeFilterOf } from "./fakeFilterOf.ts";
import { fakeNow } from "./fakeNow.ts";
import { fakeResource } from "./fakeResource.ts";

/** The resource object of an audit record: its virtual server, server, tool and prompt are relationships. */
function auditRecordResource({
  virtualServerId,
  serverId,
  toolId,
  promptId,
  ...record
}: IAuditRecord): unknown {
  return {
    ...(fakeResource("audit-records", record) as object),
    relationships: {
      virtualServer: { data: { type: "virtual-servers", id: virtualServerId } },
      server: { data: serverId === null ? null : { type: "servers", id: serverId } },
      tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
      prompt: { data: promptId === null ? null : { type: "prompts", id: promptId } },
    },
  };
}

/** A line of an OCSF export of a record: the API Activity attributes the console's tests read. */
function ocsfOf(record: IAuditRecord): unknown {
  const action = { allowed: [1, "Allowed"], denied: [2, "Denied"], observed: [3, "Observed"] }[
    record.decision
  ];
  return {
    class_uid: 6003,
    activity_id: 99,
    type_uid: 600399,
    time: Date.parse(record.startedAt),
    action_id: action[0],
    action: action[1],
    message: record.explanation.summary,
    actor: { user: { uid: record.principal } },
    src_endpoint: { name: record.client ?? "none" },
    api: { operation: record.method, request: { uid: record.id } },
    metadata: { version: "1.10.0", profiles: ["security_control"], uid: record.id },
  };
}

/** The records the `filter[…]` parameters select, newest first, as the gateway reads them. */
function selectRecords(state: IFakeGatewayState, query: URLSearchParams): IAuditRecord[] {
  const from = query.get("filter[from]");
  const to = query.get("filter[to]");
  const lists = {
    decision: fakeFilterOf(query, "decision"),
    virtualServer: fakeFilterOf(query, "virtualServer"),
    server: fakeFilterOf(query, "server"),
    tool: fakeFilterOf(query, "tool"),
    principal: fakeFilterOf(query, "principal"),
    client: fakeFilterOf(query, "client"),
  };
  const valueOf = {
    decision: (record: IAuditRecord) => record.decision,
    virtualServer: (record: IAuditRecord) => record.virtualServerId,
    server: (record: IAuditRecord) => record.serverId,
    tool: (record: IAuditRecord) => record.toolId,
    principal: (record: IAuditRecord) => record.principal,
    client: (record: IAuditRecord) => record.client,
  };
  return state.auditRecords
    .filter((record) => from === null || record.startedAt >= new Date(from).toISOString())
    .filter((record) => to === null || record.startedAt < new Date(to).toISOString())
    .filter((record) =>
      (Object.keys(lists) as (keyof typeof lists)[]).every(
        (name) => lists[name] === undefined || lists[name].includes(valueOf[name](record) ?? ""),
      ),
    )
    .toSorted((left, right) => right.startedAt.localeCompare(left.startedAt));
}

/** `GET /v1/audit-records`: cursor pages as the gateway answers them, `page[size]` records after `page[after]`. */
function listAuditRecords(state: IFakeGatewayState, query: URLSearchParams): Response {
  const size = Number(query.get("page[size]") ?? "50");
  const offset = Number(query.get("page[after]") ?? "0");
  const selected = selectRecords(state, query);
  const end = offset + size;
  return fakeDocument({
    data: selected.slice(offset, end).map(auditRecordResource),
    links: { next: end < selected.length ? `${API}/audit-records?page[after]=${end}` : null, prev: null },
  });
}

/** `GET /v1/audit-records/export`: the selected records as NDJSON, plain or OCSF, noted in `exports`. */
function exportAuditRecords(state: IFakeGatewayState, query: URLSearchParams): Response {
  if (query.get("filter[from]") === null) return fakeFailure(400, "invalid_request", "filter[from]");
  const format = query.get("format") ?? "json";
  state.exports.push({
    format,
    filter: Object.fromEntries([...query.entries()].filter(([name]) => name.startsWith("filter["))),
  });
  // Only the calls that had ended when the export ran.
  const end = Math.min(Date.parse(query.get("filter[to]") ?? fakeNow()), Date.now());
  const lines = selectRecords(state, query)
    .filter((record) => record.finishedAt !== null && Date.parse(record.finishedAt) <= end)
    .toReversed()
    .map((record) => {
      const { explanation: _explanation, ...line } = record;
      return JSON.stringify(format === "ocsf" ? ocsfOf(record) : line);
    });
  return new Response(lines.map((line) => `${line}\n`).join(""), {
    headers: { "content-type": "application/x-ndjson" },
  });
}

/**
 * The answers below `/v1/audit-records`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export function answerFakeAuditRecords(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Response {
  if (request.method !== "GET") return fakeFailure(405, "method_not_allowed");
  if (path === "") return listAuditRecords(state, query);
  if (path === "/export") return exportAuditRecords(state, query);
  const record = state.auditRecords.find((candidate) => `/${candidate.id}` === path);
  return record === undefined
    ? fakeFailure(404, "not_found")
    : fakeDocument({ data: auditRecordResource(record) });
}
