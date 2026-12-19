import type { OpenCallRecord } from "../../audit/interfaces/OpenCallRecord.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { finishToolCall } from "./finishToolCall.ts";
import { mayHaveRun } from "./mayHaveRun.ts";

/** Finalises the record of a call whose client went away; the answer reaches nobody. */
export async function cancelled(
  context: McpRequestContext,
  record: OpenCallRecord,
  upstreamDurationMs: number | undefined,
): Promise<McpOutcome> {
  context.logger.debug("tool call cancelled by the client", { auditRecordId: record.id });
  await finishToolCall(context, record, {
    outcome: "cancelled",
    ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
  });
  return { error: mayHaveRun() };
}
