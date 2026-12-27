import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ICallDecision } from "../../../interfaces/ICallDecision.ts";
import type { ICallEnding } from "../../../interfaces/ICallEnding.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IPassedOnArgs } from "../interfaces/IPassedOnArgs.ts";
import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";
import { callEndingOf } from "./callEndingOf.ts";
import { refusalReasonOf } from "./refusalReasonOf.ts";
import { notRecorded } from "./notRecorded.ts";
import { withoutEchoedCredential } from "./withoutEchoedCredential.ts";
import { cancelled } from "./cancelled.ts";
import { finishToolCall } from "./finishToolCall.ts";
import { finalOutcomeOf } from "./finalOutcomeOf.ts";
import { refused } from "./refused.ts";

/**
 * The outcome of a forwarded call that reaches the client: checked again
 * (`finalOutcomeOf`), without a repeated credential, and recorded before it
 * is passed on; an outcome the gateway refused (input request, a tool
 * changed or stopped meanwhile) is a denied call.
 *
 * @param context - The MCP request's context.
 * @param args - The call, its open record, the decision it was admitted under, the secrets not to repeat, the
 *   client's stream, the outcome of the upstream answer and how long the upstream server took, in milliseconds.
 * @returns The outcome the client gets, `-32603` when it could not be recorded, or an error of the final check.
 */
export async function passedOn(
  context: IMcpRequestContext,
  args: IPassedOnArgs,
): Promise<IResult<IMcpOutcome, IRequestError>> {
  const { call, record, decision, upstreamDurationMs } = args;
  const final = await finalOutcomeOf(context, call, args.answer);
  if (!final.isOk) return final;
  const outcome = withoutEchoedCredential(final.value, args.echoes, call.exposedName);
  if ("error" in outcome && outcome.error.data?.["reason"] === "credential_echoed") {
    context.logger.warn("tool call answer repeated its credential", { toolId: call.tool.toolId });
  }
  // A client that went away while the result was checked never gets it: the call is `cancelled`.
  if (args.stream.signal.aborted) return ok(await cancelled(context, record, upstreamDurationMs));
  // 5. Audit record and event (FUN-78), before the outcome reaches the client.
  const finished = await finishToolCall(context, {
    record,
    ...recordedEndingOf(outcome, decision, upstreamDurationMs),
  });
  return ok(finished ? outcome : { error: notRecorded(true) });
}

/**
 * How a call that reaches the client is recorded: as it ended, or `denied` when the gateway refused its outcome.
 *
 * @param outcome - The outcome the client gets.
 * @param decision - The decision the call was admitted under.
 * @param upstreamDurationMs - How long the upstream server took, in milliseconds.
 * @returns The ending and the decision to record.
 */
function recordedEndingOf(
  outcome: IMcpOutcome,
  decision: IToolCallDecision,
  upstreamDurationMs: number,
): { readonly ending: ICallEnding; readonly decision: ICallDecision } {
  const reason = "error" in outcome ? refusalReasonOf(outcome.error) : undefined;
  if (reason === undefined) return { ending: callEndingOf(outcome, upstreamDurationMs), decision };
  return {
    ending: { outcome: "denied", errorCode: "error" in outcome ? outcome.error.code : 0, upstreamDurationMs },
    decision: refused(decision, reason),
  };
}
