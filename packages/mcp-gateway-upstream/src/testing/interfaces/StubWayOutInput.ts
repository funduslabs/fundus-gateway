/** Input of `startStubWayOut`. */
export interface StubWayOutInput {
  /** The address it listens on; `127.0.0.1` by default. */
  readonly host?: string;
  /** Its port; any free one by default. */
  readonly port?: number;
  /** The origin of `url`; `http://<host>:<port>` by default. */
  readonly origin?: string;
}
