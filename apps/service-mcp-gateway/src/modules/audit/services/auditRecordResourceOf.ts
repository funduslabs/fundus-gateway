import type { IAuditRecordResource } from "../interfaces/IAuditRecordResource.ts";
import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { auditExplanationOf } from "./auditExplanationOf.ts";
import { auditRecordFieldsOf } from "./auditRecordFieldsOf.ts";

/** Turns a record into its `audit-records` resource, with the explanation of its decision. */
export function auditRecordResourceOf(row: IAuditRecordRow): IAuditRecordResource {
  return {
    type: "audit-records",
    id: row.id,
    attributes: { ...auditRecordFieldsOf(row), explanation: auditExplanationOf(row) },
    relationships: {
      virtualServer: { data: { type: "virtual-servers", id: row.virtualServerId } },
      server: { data: row.serverId === null ? null : { type: "servers", id: row.serverId } },
      tool: {
        data: row.itemType === "tool" && row.itemId !== null ? { type: "tools", id: row.itemId } : null,
      },
      prompt: {
        data: row.itemType === "prompt" && row.itemId !== null ? { type: "prompts", id: row.itemId } : null,
      },
    },
  };
}
