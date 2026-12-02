/** What a resource read expects of the answer. */
export interface ResourceReading {
  /** The operation, for errors: `GET /v1/me`. */
  readonly operation: string;
  /** The JSON:API `type` of the resource: `callers`. */
  readonly type: string;
}
