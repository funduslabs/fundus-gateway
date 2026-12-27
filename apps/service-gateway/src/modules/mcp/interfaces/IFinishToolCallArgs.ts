import type { ICallDecision } from "../../../interfaces/ICallDecision.ts";
import type { ICallEnding } from "../../../interfaces/ICallEnding.ts";
import type { IOpenCallRecord } from "../../../interfaces/IOpenCallRecord.ts";

/** What `finishToolCall` needs. */
export interface IFinishToolCallArgs {
  /** The call's open audit record. */
  readonly record: IOpenCallRecord;
  /** How the call ended. */
  readonly ending: ICallEnding;
  /** The decision to record; by default the one the record was opened under. */
  readonly decision?: ICallDecision;
}
