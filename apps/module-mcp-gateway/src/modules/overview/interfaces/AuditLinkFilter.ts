import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";

/** What a link into the audit explorer narrows the records of a range to. */
export type AuditLinkFilter = Partial<Pick<IAuditSearch, "decision" | "server" | "tool" | "virtualServer">>;
