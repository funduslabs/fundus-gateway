import type { IApprovalSnapshotTool } from "./IApprovalSnapshotTool.ts";

/** A server's request: its URL, how it reaches its target system and the tools its discovery listed. */
export interface IServerApprovalSnapshot {
  /** The MCP endpoint. */
  readonly url: string;
  /** How the target system is reached. */
  readonly credentialMode: string;
  /**
   * The tools the approval covers, each with the definition approving pins;
   * `definition` is `null` in requests opened before pinning,
   * which pin nothing.
   */
  readonly tools: readonly (IApprovalSnapshotTool & {
    readonly definition: Readonly<Record<string, unknown>> | null;
    readonly definitionHash: string;
  })[];
}
