import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { IOpenCallRecord } from "../../../interfaces/IOpenCallRecord.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IMcpStream } from "../../../interfaces/IMcpStream.ts";
import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";
import { callEndingOf } from "./callEndingOf.ts";
import { refusalReasonOf } from "./refusalReasonOf.ts";
import { notRecorded } from "./notRecorded.ts";
import type { echoesOf } from "../../../services/echoesOf.ts";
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
 * @param input - The call, its open record, the decision it was admitted under, the secrets not to repeat and the
 *   client's stream.
 * @param answer - The outcome of the upstream answer.
 * @param upstreamDurationMs - How long the upstream server took, in milliseconds.
 * @returns The outcome the client gets, `-32603` when it could not be recorded, or an error of the final check.
 */
export async function passedOn(
  context: IMcpRequestContext,
  input: {
    readonly call: IToolCallRequest;
    readonly record: IOpenCallRecord;
    readonly decision: IToolCallDecision;
    readonly echoes: ReturnType<typeof echoesOf>;
    readonly stream: IMcpStream;
  },
  answer: IMcpOutcome,
  upstreamDurationMs: number,
): Promise<IResult<IMcpOutcome, RequestError>> {
  const { call, record, decision } = input;
  const final = await finalOutcomeOf(context, call, answer);
  if (!final.isOk) return final;
  const outcome = withoutEchoedCredential(final.value, input.echoes, call.exposedName);
  if ("error" in outcome && outcome.error.data?.["reason"] === "credential_echoed") {
    context.logger.warn("tool call answer repeated its credential", { toolId: call.tool.toolId });
  }
  // A client that went away while the result was checked never gets it: the call is `cancelled`.
  if (input.stream.signal.aborted) return ok(await cancelled(context, record, upstreamDurationMs));
  // 5. Audit record and event (FUN-78), before the outcome reaches the client.
  const reason = "error" in outcome ? refusalReasonOf(outcome.error) : undefined;
  const finished = await finishToolCall(
    context,
    record,
    reason === undefined
      ? callEndingOf(outcome, upstreamDurationMs)
      : {
          outcome: "denied",
          errorCode: "error" in outcome ? outcome.error.code : 0,
          upstreamDurationMs,
        },
    reason === undefined ? decision : refused(decision, reason),
  );
  return ok(finished ? outcome : { error: notRecorded(true) });
}
