/** What a forwarded request gets while its answer streams to the client. */
export interface IMcpStream {
  /** Aborted when the client goes away: the request's upstream work must stop. */
  readonly signal: AbortSignal;
  /** Sends a notification to the client ahead of the answer, e.g. `notifications/progress`. */
  readonly notify: (method: string, params: Readonly<Record<string, unknown>>) => void;
}
