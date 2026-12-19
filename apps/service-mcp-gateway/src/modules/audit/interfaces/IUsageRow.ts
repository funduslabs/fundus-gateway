/** A row of the grouped count of `countUsage`; PostgreSQL's `bigint` counts arrive as text. */
export interface IUsageRow extends Record<string, unknown> {
  /** `grouping(server_id, virtual_server_id)`: a bit is set for each column the grouping set leaves out. */
  readonly grouping_set: number;
  /** The server of the calls, `null` outside the grouping per server or for calls that reached none. */
  readonly server_id: string | null;
  /** The virtual server of the calls, `null` outside the grouping per virtual server. */
  readonly virtual_server_id: string | null;
  /** How many calls, whatever their decision, as text. */
  readonly calls: string;
  /** How many distinct callers, as text. */
  readonly people: string;
  /** How many of the calls were denied, as text. */
  readonly denied: string;
  /** How many of the calls observe mode let through, as text. */
  readonly observed: string;
  /** How many distinct servers the calls reached, as text. */
  readonly servers: string;
  /** How many distinct virtual servers the calls came through, as text. */
  readonly virtual_servers: string;
}
