import type { CallDecision } from "../../audit/interfaces/CallDecision.ts";
import type { CallEnding } from "../../audit/interfaces/CallEnding.ts";
import { finishCallRecord } from "../../audit/services/finishCallRecord.ts";
import type { OpenCallRecord } from "../../audit/interfaces/OpenCallRecord.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";

/**
 * Writes the final state of an `in_flight` record with the call's one
 * event under `decision`: the one the call was admitted under, or `denied`
 * by a refusal after the upstream request. `false` when it could not be
 * written: the client is then told the call may have run, and the record
 * is left `in_flight` for the sweeper.
 */
export async function finishToolCall(
  context: McpRequestContext,
  record: OpenCallRecord,
  ending: CallEnding,
  decision: CallDecision = record.decision,
): Promise<boolean> {
  const finished = await finishCallRecord(context, { record, decision, ending });
  if (finished.isOk) return true;
  context.logger.error("tool call not recorded", errorFieldsOf(finished.error.cause ?? finished.error));
  return false;
}
