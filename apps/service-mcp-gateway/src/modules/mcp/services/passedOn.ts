import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { OpenCallRecord } from "../../audit/interfaces/OpenCallRecord.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { McpStream } from "../../../interfaces/McpStream.ts";
import type { ToolCallDecision } from "../interfaces/ToolCallDecision.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";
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
 */
export async function passedOn(
  context: McpRequestContext,
  input: {
    readonly call: ToolCallRequest;
    readonly record: OpenCallRecord;
    readonly decision: ToolCallDecision;
    readonly echoes: ReturnType<typeof echoesOf>;
    readonly stream: McpStream;
  },
  answer: McpOutcome,
  upstreamDurationMs: number,
): Promise<IResult<McpOutcome, RequestError>> {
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
