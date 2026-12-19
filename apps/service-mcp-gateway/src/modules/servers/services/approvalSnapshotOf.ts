import type { ServerApprovalSnapshot } from "../../../interfaces/ServerApprovalSnapshot.ts";
import type { NewTool } from "../interfaces/NewTool.ts";
import type { ServerRow } from "../../../interfaces/ServerRow.ts";
import type { ToolRow } from "../../../interfaces/ToolRow.ts";
import { sharedCredentialModes } from "../constants/sharedCredentialModes.ts";

/**
 * What a server's approval request approves: its URL, its
 * credential mode and the tools its discovery listed, each with its full
 * definition and the hash approving pins, and the warning that
 * one credential serves every user when it does.
 */
export function approvalSnapshotOf(
  server: ServerRow,
  tools: readonly (NewTool | ToolRow)[],
): { readonly snapshot: ServerApprovalSnapshot; readonly warnings: "shared_credential"[] } {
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
