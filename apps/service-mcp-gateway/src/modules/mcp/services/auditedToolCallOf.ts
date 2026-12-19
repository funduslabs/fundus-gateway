import type { IAuditedCall } from "../../../interfaces/IAuditedCall.ts";
import type { ICallableTool } from "../interfaces/ICallableTool.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";

/** How each credential mode reaches the target system, as the audit records it. */
const CREDENTIAL_KINDS: Readonly<Record<string, IAuditedCall["credentialKind"]>> = {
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
 *
 * @param context - The MCP request's context with the virtual server, receipt time and request size.
 * @param input - The exposed name, the selected tool and server IDs and the stored tool, if known.
 * @returns The audited call, started when the request was received.
 */
export function auditedToolCallOf(
  context: IMcpRequestContext,
  input: {
    readonly exposedName: string;
    readonly selected: { readonly toolId: string; readonly serverId: string };
    readonly tool?: ICallableTool;
  },
): IAuditedCall {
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
