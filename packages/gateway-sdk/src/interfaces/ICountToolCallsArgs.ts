/** What `audit.countToolCalls` asks for. */
export interface ICountToolCallsArgs {
  /** The id of the gateway, which is the id of its organization. */
  readonly gatewayId: string;
  /** A finished day, UTC, as `YYYY-MM-DD`, at most seven days back. */
  readonly date: string;
  /** The ids of the users whose calls are counted, at most 10,000; nobody else's are. */
  readonly userIds: readonly string[];
}
