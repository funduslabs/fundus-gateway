/** The server of a connection as the call path and the definition checks know it. */
export interface ConnectionServer {
  /** `srv_…`. */
  readonly id: string;
  /** Its URL now; a connection made for another is not used. */
  readonly url: string;
  /** When its OAuth configuration last changed; a target found before is stale. */
  readonly configuredAt: Date | null;
}
