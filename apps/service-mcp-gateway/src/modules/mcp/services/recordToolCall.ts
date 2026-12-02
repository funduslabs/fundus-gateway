import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";

/**
 * Step 4 of the call path (ADR 0017 §2): the audit record of the call and
 * its one `FundusEvent` (`mcp_gateway.tool_called` or
 * `mcp_gateway.tool_denied`), in one transaction, before the outcome
 * reaches the client (ADR 0002 §8). `outcome` is what the client gets,
 * `undefined` when it went away. Until the audit work (FUN-78) lands, a
 * call leaves only its access log line.
 */
export async function recordToolCall(
  _context: McpRequestContext,
  _call: ToolCallRequest,
  _outcome: McpOutcome | undefined,
): Promise<void> {}
