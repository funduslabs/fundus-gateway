/** One tool an approval covers. */
export interface ApprovalSnapshotTool {
  /** UUIDv7. */
  readonly id: string;
  /** The tool's name at the server. */
  readonly name: string;
  /** The name clients see. */
  readonly exposedName: string;
}
