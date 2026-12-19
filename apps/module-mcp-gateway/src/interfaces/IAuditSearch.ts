import type { IAuditDecisionFilter } from "./IAuditDecisionFilter.ts";
import type { IAuditRange } from "./IAuditRange.ts";

/**
 * What the explorer shows, as its URL says it: the range, the filters and
 * the record whose details are open. Links into the explorer (the would-be
 * denials of the access screens) set the same parameters.
 */
export interface IAuditSearch {
  /** The range of time the explorer shows. */
  readonly range: IAuditRange;
  /** The start of a custom range (ISO 8601). */
  readonly from?: string;
  /** The end of a custom range (ISO 8601), exclusive. */
  readonly to?: string;
  /** The decisions the explorer shows. */
  readonly decision: IAuditDecisionFilter;
  /** The virtual server the records are filtered by. */
  readonly virtualServer?: string;
  /** The server the records are filtered by. */
  readonly server?: string;
  /** The tool the records are filtered by. */
  readonly tool?: string;
  /** A pseudonym `psn_…` or a service account id, a UUID. */
  readonly principal?: string;
  /** The label of an MCP client, `Client 2`. */
  readonly client?: string;
  /** The record whose details are open. */
  readonly record?: string;
}
