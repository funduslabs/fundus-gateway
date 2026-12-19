import type { ICallDecision } from "../../../interfaces/ICallDecision.ts";
import type { ICallEnding } from "../../../interfaces/ICallEnding.ts";
import { finishCallRecord } from "../../../services/finishCallRecord.ts";
import type { IOpenCallRecord } from "../../../interfaces/IOpenCallRecord.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";

/**
 * Writes the final state of an `in_flight` record with the call's one
 * event under `decision`: the one the call was admitted under, or `denied`
 * by a refusal after the upstream request. `false` when it could not be
 * written: the client is then told the call may have run, and the record
 * is left `in_flight` for the sweeper.
 *
 * @param context - The MCP request's context.
 * @param record - The call's open audit record.
 * @param ending - How the call ended.
 * @param decision - The decision to record; by default the one the record was opened under.
 * @returns Whether the final state was written.
 */
export async function finishToolCall(
  context: IMcpRequestContext,
  record: IOpenCallRecord,
  ending: ICallEnding,
  decision: ICallDecision = record.decision,
): Promise<boolean> {
  const finished = await finishCallRecord(context, { record, decision, ending });
  if (finished.isOk) return true;
  context.logger.error("tool call not recorded", errorFieldsOf(finished.error.cause ?? finished.error));
  return false;
}
