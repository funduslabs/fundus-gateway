/** The fields a log entry may carry about a caught error. */
export type IErrorFields = {
  readonly error: {
    readonly name: string;
    readonly code?: string;
    readonly stack?: string;
  };
};
