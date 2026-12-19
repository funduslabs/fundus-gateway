import type { IRequestContext } from "./IRequestContext.ts";

/** What recording a call needs of the request: the caller, its trace, the pseudonymisation and the database. */
export type IAuditContext = Pick<
  IRequestContext,
  "caller" | "trace" | "pseudonymizer" | "database" | "start" | "logger" | "config"
>;
