import type { IServerApprovalSnapshot } from "../interfaces/IServerApprovalSnapshot.ts";
import type { INewTool } from "../interfaces/INewTool.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";
import type { IToolRow } from "../interfaces/IToolRow.ts";
import { sharedCredentialModes } from "../constants/sharedCredentialModes.ts";

/**
 * What a server's approval request approves: its URL, its
 * credential mode and the tools its discovery listed, each with its full
 * definition and the hash approving pins, and the warning that
 * one credential serves every user when it does.
 */
export function approvalSnapshotOf(
  server: IServerRow,
  tools: readonly (INewTool | IToolRow)[],
): { readonly snapshot: IServerApprovalSnapshot; readonly warnings: "shared_credential"[] } {
  return {
    snapshot: {
      url: server.url,
      credentialMode: server.credentialMode,
      tools: tools
        .map((tool) => ({
          id: tool.id,
          name: tool.name,
          exposedName: tool.exposedName,
          definition: { ...tool.definition },
          definitionHash: tool.definitionHash,
        }))
        .toSorted((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0)),
    },
    warnings: sharedCredentialModes.includes(server.credentialMode) ? ["shared_credential"] : [],
  };
}
