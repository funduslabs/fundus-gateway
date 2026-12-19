import type { IOpenCallRecord } from "../../../interfaces/IOpenCallRecord.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { finishToolCall } from "./finishToolCall.ts";
import { mayHaveRun } from "./mayHaveRun.ts";

/** Finalises the record of a call whose client went away; the answer reaches nobody. */
export async function cancelled(
  context: IMcpRequestContext,
  record: IOpenCallRecord,
  upstreamDurationMs: number | undefined,
): Promise<IMcpOutcome> {
  context.logger.debug("tool call cancelled by the client", { auditRecordId: record.id });
  await finishToolCall(context, record, {
    outcome: "cancelled",
    ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
  });
  return { error: mayHaveRun() };
}
