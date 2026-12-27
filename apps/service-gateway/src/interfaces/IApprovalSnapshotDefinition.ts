/** A tool definition as the server listed it, and its pinned hash. */
export interface IApprovalSnapshotDefinition {
  /** Every member as the server listed it. */
  readonly definition: Readonly<Record<string, unknown>>;
  /** SHA-256 of its canonical form. */
  readonly definitionHash: string;
}
