import type { IOpenCallRecord } from "../../../interfaces/IOpenCallRecord.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { finishToolCall } from "./finishToolCall.ts";
import { mayHaveRun } from "./mayHaveRun.ts";

/**
 * Finalises the record of a call whose client went away; the answer reaches nobody.
 *
 * @param context - The MCP request's context.
 * @param record - The call's open audit record.
 * @param upstreamDurationMs - How long the upstream server took, in milliseconds; undefined when it did not answer.
 * @returns The `-32603` outcome of a call that may have run.
 */
export async function cancelled(
  context: IMcpRequestContext,
  record: IOpenCallRecord,
  upstreamDurationMs: number | undefined,
): Promise<IMcpOutcome> {
  context.logger.debug("tool call cancelled by the client", { auditRecordId: record.id });
  await finishToolCall(context, {
    record,
    ending: { outcome: "cancelled", ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }) },
  });
  return { error: mayHaveRun() };
}
