import type { AuditedCall } from "../../audit/interfaces/AuditedCall.ts";
import type { CallableTool } from "../interfaces/CallableTool.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";

/** How each credential mode reaches the target system, as the audit records it. */
const CREDENTIAL_KINDS: Readonly<Record<string, AuditedCall["credentialKind"]>> = {
  none: "none",
  secret_reference: "shared",
  dynamic_secret: "shared",
  stored_secret: "shared",
  oauth_per_person: "personal",
};

/**
 * A `tools/call` as its audit record holds it: the route and
 * request, the selected tool and its server, and, once the stored tool is
 * known, its upstream name, pinned hash and how its server is reached.
 */
export function auditedToolCallOf(
  context: McpRequestContext,
  input: {
    readonly exposedName: string;
    readonly selected: { readonly toolId: string; readonly serverId: string };
    readonly tool?: CallableTool;
  },
): AuditedCall {
  const { exposedName, selected, tool } = input;
  const credentialKind = tool === undefined ? undefined : CREDENTIAL_KINDS[tool.credentialMode];
  return {
    startedAt: new Date(context.receivedAt),
    virtualServerId: context.virtualServer.id,
    method: "tools/call",
    itemType: "tool",
    serverId: selected.serverId,
    itemId: selected.toolId,
    exposedName,
    requestBytes: context.requestBytes,
    ...(tool === undefined
      ? {}
      : {
          upstreamName: tool.name,
          ...(tool.approvedDefinitionHash === null ? {} : { definitionHash: tool.approvedDefinitionHash }),
        }),
    ...(credentialKind === undefined ? {} : { credentialKind }),
  };
}
