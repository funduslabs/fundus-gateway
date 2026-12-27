/** A request the console sent to `/api/`, as `fetchHandlers` records it in `window.apiRequests`. */
export interface IRecordedRequest {
  readonly method: string;
  readonly url: string;
  /** The headers, with lower-case names. */
  readonly headers: Readonly<Record<string, string>>;
  /** The body as JSON (as text where it is no JSON), or `null` without one. */
  readonly body: unknown;
}
