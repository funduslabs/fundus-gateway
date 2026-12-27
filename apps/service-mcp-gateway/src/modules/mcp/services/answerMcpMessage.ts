import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { resolveVirtualServer } from "../../../services/resolveVirtualServer.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IMcpHeaders } from "../interfaces/IMcpHeaders.ts";
import type { IMcpMessage } from "../interfaces/IMcpMessage.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpReply } from "../../../interfaces/IMcpReply.ts";
import type { IMcpResponse } from "../../../interfaces/IMcpResponse.ts";
import type { IJsonRpcId } from "../../../interfaces/IJsonRpcId.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IVirtualServerResource } from "../../../interfaces/IVirtualServerResource.ts";
import type { IMcpForward } from "../interfaces/IMcpForward.ts";
import { acceptedNotifications } from "../constants/acceptedNotifications.ts";
import { META_KEYS } from "../constants/META_KEYS.ts";
import { methodsAdmittingInTheirEvaluation } from "../constants/methodsAdmittingInTheirEvaluation.ts";
import { SERVER_NAME } from "../constants/SERVER_NAME.ts";
import { methodNotFound } from "../errors/methodNotFound.ts";
import { notificationRefused } from "../errors/notificationRefused.ts";
import { admitCaller } from "./admitCaller.ts";
import { checkMcpHeaders } from "./checkMcpHeaders.ts";
import { isObjectRecord } from "./isObjectRecord.ts";
import { mcpMethods } from "./mcpMethods.ts";
import { readRequestMeta } from "./readRequestMeta.ts";
import { mcpRequestContextOf } from "./mcpRequestContextOf.ts";

/**
 * Answers one MCP message to a virtual server, after the product JWT and
 * the protocol headers were read, in this order: headers
 * compared with the body, `_meta` read, the method looked up (`404`
 * `-32601`), the virtual server resolved in the caller's tenant (`404`,
 * the same for one of another tenant), `gateway#admitted` checked, then
 * the method's handler; `tools/list` and `tools/call` check
 * `gateway#admitted` themselves, in their one evaluation
 * (`methodsAdmittingInTheirEvaluation`). A request the handler forwards upstream is
 * answered on an event stream whose last message is its response. A notification is accepted (`202`) once the
 * virtual server is known and the caller admitted; a refused one has no
 * id to answer, so it is `403` with the refusal. The principal and the client (`act`) come from
 * the JWT only. A refusal before the method runs is an `McpError`.
 *
 * @param context - The request's context with the caller, tenant and build.
 * @param input - The virtual server's slug, the protocol headers, the parsed message and the body's size in bytes.
 * @returns The reply: `accepted` for a notification, a JSON-RPC response, or a stream; or the error before the method.
 */
export async function answerMcpMessage(
  context: IRequestContext,
  input: {
    readonly slug: string;
    readonly headers: IMcpHeaders;
    readonly message: IMcpMessage;
    readonly requestBytes: number;
  },
): Promise<IResult<IMcpReply, IRequestError>> {
  const { headers, message } = input;
  const checked = checkMcpHeaders(headers, message);
  if (!checked.isOk) return checked;
  const { id } = message;
  if (id === undefined) return answerNotification(context, input);
  const read = readRequestMeta(headers, message);
  if (!read.isOk) return read;
  const handler = Object.hasOwn(mcpMethods, message.method) ? mcpMethods[message.method] : undefined;
  if (handler === undefined) return err(methodNotFound());
  const admitted = await admittedVirtualServerOf(context, input.slug, message.method);
  if (!admitted.isOk) return admitted;
  if ("refusal" in admitted.value) {
    return ok({ kind: "response", response: { jsonrpc: "2.0", id, error: admitted.value.refusal } });
  }
  const { virtualServer } = admitted.value;
  const answered = await handler(
    mcpRequestContextOf(context, { ...input, id, meta: read.value, virtualServer }),
  );
  if (!answered.isOk) return answered;
  const serverInfo = {
    name: SERVER_NAME,
    title: virtualServer.attributes.name,
    version: context.build.version,
  };
  return ok(replyOf(answered.value, id, serverInfo));
}

/**
 * Accepts a notification once the virtual server is known and the caller admitted.
 *
 * @param context - The request's context with the caller and tenant.
 * @param input - The virtual server's slug and the parsed message.
 * @returns `accepted`, or the error: `-32601` for a notification the gateway does not accept, `404`, or the refusal.
 */
async function answerNotification(
  context: IRequestContext,
  input: { readonly slug: string; readonly message: IMcpMessage },
): Promise<IResult<IMcpReply, IRequestError>> {
  const { message } = input;
  if (!acceptedNotifications.includes(message.method)) return err(methodNotFound());
  const resolved = await resolveVirtualServer(context, input.slug);
  if (!resolved.isOk) return resolved;
  if (resolved.value === undefined) return err(notFoundError("The virtual server"));
  const refusal = await admitCaller(context, message.method);
  if (!refusal.isOk) return refusal;
  if (refusal.value !== undefined) return err(notificationRefused(refusal.value));
  return ok({ kind: "accepted" });
}

/**
 * The virtual server of the slug in the caller's tenant, once `gateway#admitted` admits the caller; a method that
 * checks it in its own evaluation is not checked here.
 *
 * @param context - The request's context with the caller and tenant.
 * @param slug - The virtual server's slug.
 * @param method - The method of the request.
 * @returns The virtual server or the admission's refusal; `404` for an unknown virtual server.
 */
async function admittedVirtualServerOf(
  context: IRequestContext,
  slug: string,
  method: string,
): Promise<
  IResult<
    { readonly virtualServer: IVirtualServerResource } | { readonly refusal: IJsonRpcErrorObject },
    IRequestError
  >
> {
  const resolved = await resolveVirtualServer(context, slug);
  if (!resolved.isOk) return resolved;
  const virtualServer = resolved.value;
  if (virtualServer === undefined) return err(notFoundError("The virtual server"));
  if (methodsAdmittingInTheirEvaluation.includes(method)) return ok({ virtualServer });
  const refusal = await admitCaller(context, method);
  if (!refusal.isOk) return refusal;
  return ok(refusal.value === undefined ? { virtualServer } : { refusal: refusal.value });
}

/**
 * The reply of a handler's answer: a response, or a stream whose last message is the response.
 *
 * @param answer - The handler's outcome, or the work that runs while the answer streams.
 * @param id - The request's id.
 * @param serverInfo - The gateway's `serverInfo`, added to every result's `_meta`.
 * @returns The reply.
 */
function replyOf(
  answer: IMcpOutcome | { readonly forward: IMcpForward },
  id: IJsonRpcId,
  serverInfo: Readonly<Record<string, string>>,
): IMcpReply {
  if ("forward" in answer) {
    const { forward } = answer;
    return { kind: "stream", id, run: async (stream) => responseOf(await forward(stream), id, serverInfo) };
  }
  return { kind: "response", response: responseOf(answer, id, serverInfo) };
}

/**
 * The JSON-RPC response of an outcome; an upstream result's `_meta` is passed on, unless it is no object.
 *
 * @param outcome - The outcome.
 * @param id - The request's id.
 * @param serverInfo - The gateway's `serverInfo`.
 * @returns The response.
 */
function responseOf(
  outcome: IMcpOutcome,
  id: IJsonRpcId,
  serverInfo: Readonly<Record<string, string>>,
): IMcpResponse {
  if ("error" in outcome) return { jsonrpc: "2.0", id, error: outcome.error };
  const given = outcome.result["_meta"];
  const resultMeta = isObjectRecord(given) && !Array.isArray(given) ? given : {};
  return {
    jsonrpc: "2.0",
    id,
    result: { ...outcome.result, _meta: { ...resultMeta, [META_KEYS.serverInfo]: serverInfo } },
  };
}
