import type { IAuditedCall } from "../../../interfaces/IAuditedCall.ts";
import { recordCall } from "../../../services/recordCall.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";
import { callEndingOf } from "./callEndingOf.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { notRecorded } from "./notRecorded.ts";

/**
 * The audit step of a call that ends before any upstream request: its final record in one transaction, before the
 * outcome reaches the client; a call is no event. `decision` is the
 * authorisation's (`authorizeToolCall`), turned `denied` by a later step
 * that refused the call; a `denied` call ends `denied` with the error's
 * code, any other is a failure of the gateway under its decision
 * (`failed`). When the call
 * cannot be recorded, also for a user who was erased, the
 * client gets `-32603` instead, and nothing ran.
 *
 * @param context - The MCP request's context.
 * @param input - The audited call, the decision to record and the error the call ends with.
 * @returns The outcome with `error`, or with `-32603` when the call could not be recorded.
 */
export async function recordToolCall(
  context: IMcpRequestContext,
  input: {
    readonly call: IAuditedCall;
    readonly decision: IToolCallDecision;
    readonly error: IJsonRpcErrorObject;
  },
): Promise<{ readonly error: IJsonRpcErrorObject }> {
  const { call, decision, error } = input;
  const recorded = await recordCall(context, {
    call,
    decision,
    ending:
      decision.decision === "denied" ? { outcome: "denied", errorCode: error.code } : callEndingOf({ error }),
  });
  if (!recorded.isOk) {
    context.logger.error("tool call not recorded", errorFieldsOf(recorded.error.cause ?? recorded.error));
    return { error: notRecorded(false) };
  }
  return { error };
}
