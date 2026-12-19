/** The fields a log entry may carry about a caught error. */
export interface IErrorFields {
  /** Other fields of the entry; the logger takes any. */
  readonly [field: string]: unknown;
  /** The error's name, code and stack, never its message, which may hold upstream content or secrets. */
  readonly error: {
    readonly name: string;
    readonly code?: string;
    readonly stack?: string;
  };
}
