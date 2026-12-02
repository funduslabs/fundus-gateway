import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import type { CallableTool } from "../interfaces/CallableTool.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";

/** `-32602`: a selected tool its server no longer lists, or that moved to another server (ADR 0012 §4). */
export function toolUnavailable(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.invalidParams,
    message: `The tool ${exposedName} is no longer offered by its server; ask the owner of the virtual server to remove it.`,
    data: { reason: "tool_unavailable" },
  };
}

/**
 * Why a selected tool cannot be called now, or `undefined` when it can
 * (ADR 0002 §2.6 step 6, §9): a tool that moved to another server is
 * unavailable (`toolUnavailable`); a tool stopped by a
 * kill switch, on its own or with its server, or of a blocked server is
 * stopped (`-31003`, no reason, no name, no scope); a server or a tool without an
 * approved, pinned definition awaits approval (`-31002`); a server whose
 * tools were not listed in full within two check intervals (`checkedBefore`
 * and earlier, or never) is unavailable (`-31005`). The precedence is
 * kill switch, then approval. Without `checkedBefore`, freshness is not
 * looked at (the second look before a result is passed on, ADR 0013 §2.5).
 */
export function toolRefusalOf(
  exposedName: string,
  selected: { readonly toolId: string; readonly serverId: string },
  tool: CallableTool,
  checkedBefore?: Date,
): JsonRpcErrorObject | undefined {
  if (tool.serverId !== selected.serverId) return toolUnavailable(exposedName);
  if (tool.stopped || tool.serverStatus === "blocked") {
    return {
      code: mcpErrorCodes.stopped,
      message: "An administrator has stopped this tool.",
      data: { reason: "stopped" },
    };
  }
  if (
    tool.serverStatus !== "approved" ||
    tool.status !== "approved" ||
    tool.approvedDefinition === null ||
    tool.approvedDefinitionHash === null
  ) {
    return {
      code: mcpErrorCodes.awaitingApproval,
      message: `The tool ${exposedName} is not approved; it can be called once an administrator approves its current definition.`,
      data: { reason: "awaiting_approval" },
    };
  }
  if (checkedBefore !== undefined && (tool.checkedAt === null || tool.checkedAt <= checkedBefore)) {
    return {
      code: mcpErrorCodes.upstreamUnavailable,
      message: `The server of the tool ${exposedName} has not answered the gateway's checks recently; try again later.`,
      data: { reason: "server_unchecked" },
    };
  }
  return undefined;
}
