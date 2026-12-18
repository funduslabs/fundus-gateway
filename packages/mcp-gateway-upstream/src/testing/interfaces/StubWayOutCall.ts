/** One call the stub way out received. */
export interface StubWayOutCall {
  /** The method of the call. */
  readonly method: string;
  /** The URL it named in `X-Fundus-Url`; empty when it named none. */
  readonly url: string;
  /** The `tenantId` of its JWT; absent when the JWT was refused. */
  readonly tenantId?: string;
  /** The way out's own refusal, or absent when the call was passed on. */
  readonly refused?: string;
}
