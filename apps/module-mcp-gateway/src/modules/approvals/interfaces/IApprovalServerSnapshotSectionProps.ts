import type { IServerSnapshot } from "./IServerSnapshot.ts";

/** The server's request whose snapshot is shown. */
export interface IApprovalServerSnapshotSectionProps {
  /** The snapshot of the server as the request pins it. */
  readonly snapshot: IServerSnapshot;
}
