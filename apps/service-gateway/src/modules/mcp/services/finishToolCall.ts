import { finishCallRecord } from "../../../services/finishCallRecord.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IFinishToolCallArgs } from "../interfaces/IFinishToolCallArgs.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";

/**
 * Writes the final state of an `in_flight` record with the call's one
 * event under `decision`: the one the call was admitted under, or `denied`
 * by a refusal after the upstream request. `false` when it could not be
 * written: the client is then told the call may have run, and the record
 * is left `in_flight` for the sweeper.
 *
 * @param context - The MCP request's context.
 * @param args - The call's open audit record, how the call ended and the decision to record (by default the one the
 *   record was opened under).
 * @returns Whether the final state was written.
 */
export async function finishToolCall(
  context: IMcpRequestContext,
  args: IFinishToolCallArgs,
): Promise<boolean> {
  const { record, ending, decision = record.decision } = args;
  const finished = await finishCallRecord(context, { record, decision, ending });
  if (finished.isOk) return true;
  context.logger.error("tool call not recorded", errorFieldsOf(finished.error.cause ?? finished.error));
  return false;
}
