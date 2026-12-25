import type { IAuditRecordRow } from "../interfaces/IAuditRecordRow.ts";
import { CONSOLE_LABEL } from "../constants/CONSOLE_LABEL.ts";
import { SESSION_CLIENT_ID } from "../constants/SESSION_CLIENT_ID.ts";

/**
 * The label the audit API names a client by: "Client <number>", from its
 * number in the tenant, or "Console" for a call with a browser session;
 * `null` for a call without a client. Never derived from the id or
 * registered name of an MCP client.
 *
 * @param record - The client's id and its number in the tenant, as the record holds them.
 * @returns The label, or `null` without a client.
 */
export function clientLabelOf(record: Pick<IAuditRecordRow, "clientId" | "clientNumber">): string | null {
  if (record.clientNumber !== null) return `Client ${record.clientNumber}`;
  return record.clientId === SESSION_CLIENT_ID ? CONSOLE_LABEL : null;
}
