import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow } from "./fakeNow.ts";

/**
 * Records a call of the session at the top of the audit log, let through by observe mode.
 * @param state The fake gateway's state.
 * @param client The label of the client that made it.
 */
export function fakeRecordCall(state: IFakeGatewayState, client: string): void {
  const like = state.auditRecords.find((record) => record.decision === "observed");
  if (like === undefined) throw new Error("The audit log holds no observed call to record another one like.");
  const now = new Date(fakeNow()).toISOString();
  const id = fakeNextId(state, "aud");
  state.auditRecords = [{ ...like, id, client, startedAt: now, finishedAt: now }, ...state.auditRecords];
}
