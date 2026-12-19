import type { IAuditReason } from "../../../interfaces/IAuditReason.ts";

/** A row of the grouped count of `countDenials`; PostgreSQL's `bigint` counts arrive as text. */
export interface IDenialRow extends Record<string, unknown> {
  /** `grouping(reason, server_id, tool_id)`: a bit is set for each column the grouping set leaves out. */
  readonly grouping_set: number;
  /** The reason of the denials, `null` outside the grouping per reason. */
  readonly reason: IAuditReason | null;
  /** The server of the denials, `null` outside the groupings per server and per tool. */
  readonly server_id: string | null;
  /** The tool of the denials, `null` outside the grouping per tool. */
  readonly tool_id: string | null;
  /** How many calls were denied, as text. */
  readonly calls: string;
  /** How many distinct callers were denied, as text. */
  readonly people: string;
  /** How many distinct tools the denials hit, as text. */
  readonly tools: string;
  /** How many distinct servers the denials hit, as text. */
  readonly servers: string;
}
