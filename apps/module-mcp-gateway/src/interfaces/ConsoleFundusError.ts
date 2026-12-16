/** What the console reads of a `FundusError`: its code, HTTP status and details. */
export interface ConsoleFundusError extends Error {
  /** The error code, such as `not_found` or the gateway's `credential_rejected`. */
  readonly code: string;
  /** The HTTP status of the answer. */
  readonly status: number;
  /** The error objects of the answer (`errors`) and other details. */
  readonly details: Record<string, unknown> | undefined;
}
