import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/** What recording a call needs of the request: the caller, its trace, the pseudonymisation and the database. */
export type AuditContext = Pick<
  RequestContext,
  "caller" | "trace" | "pseudonymizer" | "database" | "start" | "logger" | "config"
>;
