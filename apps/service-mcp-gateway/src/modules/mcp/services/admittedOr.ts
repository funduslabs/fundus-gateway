import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { admitCaller } from "./admitCaller.ts";

/** `error`, unless the caller is not admitted to the gateway at all: then that refusal (`admitCaller`). */
export async function admittedOr(
  context: McpRequestContext,
  error: JsonRpcErrorObject,
): Promise<IResult<McpOutcome, RequestError>> {
  const refusal = await admitCaller(context, context.message.method);
  return refusal.isOk ? ok({ error: refusal.value ?? error }) : refusal;
}
