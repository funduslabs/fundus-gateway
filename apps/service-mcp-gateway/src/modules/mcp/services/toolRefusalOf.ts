import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { ICallableTool } from "../interfaces/ICallableTool.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import { toolUnavailable } from "./toolUnavailable.ts";
import { toolStopped } from "./toolStopped.ts";
import { isToolStopped } from "./isToolStopped.ts";

/**
 * Why a selected tool cannot be called now, or `undefined` when it can
 * (step 6 of the order in `answerMcpMessage`): a tool that moved to another server is
 * unavailable (`toolUnavailable`); a server or a tool without an
 * approved, pinned definition awaits approval (`-31002`); a server whose
 * tools were not listed in full within two check intervals (`checkedBefore`
 * and earlier, or never) is unavailable (`-31005`). A kill switch never
 * refuses here: SpiceDB's exclusion alone decides about it. A tool
 * PostgreSQL holds as stopped (`isToolStopped`) only changes how a refusal
 * of approval or freshness is told: as `toolStopped`, so a stop keeps its
 * precedence. Without `checkedBefore`, freshness is not looked at (the
 * second look before a result is passed on).
 *
 * @param exposedName - The name the client called the tool by, used in the messages.
 * @param selected - The tool and server IDs the virtual server selected.
 * @param tool - The stored tool with its status, pin, server status and last check.
 * @param checkedBefore - The time a server's last full listing must be later than; undefined skips the freshness check.
 * @returns The JSON-RPC error that refuses the call, or undefined when the tool can be called.
 */
export function toolRefusalOf(
  exposedName: string,
  selected: { readonly toolId: string; readonly serverId: string },
  tool: ICallableTool,
  checkedBefore?: Date,
): IJsonRpcErrorObject | undefined {
  if (tool.serverId !== selected.serverId) return toolUnavailable(exposedName);
  const refusal = approvalOrFreshnessRefusalOf(exposedName, tool, checkedBefore);
  return refusal !== undefined && isToolStopped(tool) ? toolStopped : refusal;
}

/** The refusal of a tool that awaits approval (`-31002`) or whose server was not checked recently (`-31005`). */
function approvalOrFreshnessRefusalOf(
  exposedName: string,
  tool: ICallableTool,
  checkedBefore: Date | undefined,
): IJsonRpcErrorObject | undefined {
  if (
    tool.serverStatus !== "approved" ||
    tool.status !== "approved" ||
    tool.approvedDefinition === null ||
    tool.approvedDefinitionHash === null
  ) {
    return {
      code: MCP_ERROR_CODES.awaitingApproval,
      message: `The tool ${exposedName} is not approved; it can be called once an administrator approves its current definition.`,
      data: { reason: "awaiting_approval" },
    };
  }
  if (checkedBefore !== undefined && (tool.checkedAt === null || tool.checkedAt <= checkedBefore)) {
    return {
      code: MCP_ERROR_CODES.upstreamUnavailable,
      message: `The server of the tool ${exposedName} has not answered the gateway's checks recently; try again later.`,
      data: { reason: "server_unchecked" },
    };
  }
  return undefined;
}
