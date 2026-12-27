import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { admitCaller } from "./admitCaller.ts";

/**
 * `error`, unless the caller is not admitted to the gateway at all: then that refusal (`admitCaller`).
 *
 * @param context - The MCP request's context, whose method the admission check is timed for.
 * @param error - The JSON-RPC error to answer an admitted caller with.
 * @returns The outcome with `error` or the admission's refusal, or an error when SpiceDB could not be asked.
 */
export async function admittedOr(
  context: IMcpRequestContext,
  error: IJsonRpcErrorObject,
): Promise<IResult<IMcpOutcome, IRequestError>> {
  const refusal = await admitCaller(context, context.message.method);
  return refusal.isOk ? ok({ error: refusal.value ?? error }) : refusal;
}
