import type { AuditRecordRow } from "./AuditRecordRow.ts";

/**
 * What a re-identification needs of an audit record it cites: whose it is, and the client behind its label, which only the
 * requester of an approved re-identification is shown.
 */
export type CitedAuditRecord = Pick<
  AuditRecordRow,
  "id" | "principalType" | "principal" | "clientId" | "clientNumber" | "clientName"
>;
