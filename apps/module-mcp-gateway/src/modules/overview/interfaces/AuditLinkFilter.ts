import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";

/** What a link into the audit explorer narrows the records of a range to. */
export type AuditLinkFilter = Partial<Pick<AuditSearch, "decision" | "server" | "tool" | "virtualServer">>;
