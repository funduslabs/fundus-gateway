/** A custom issue a schema's refinement reports: where and why. */
export interface ISchemaIssue {
  /** The path of the field the issue is about. */
  readonly path: readonly string[];
  /** What is wrong, for people. */
  readonly message: string;
}
