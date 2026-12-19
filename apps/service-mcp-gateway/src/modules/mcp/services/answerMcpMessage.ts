import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { resolveVirtualServer } from "../../../services/resolveVirtualServer.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IMcpHeaders } from "../interfaces/IMcpHeaders.ts";
import type { IMcpMessage } from "../interfaces/IMcpMessage.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpReply } from "../../../interfaces/IMcpReply.ts";
import type { IMcpResponse } from "../../../interfaces/IMcpResponse.ts";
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
): Promise<IResult<IMcpReply, RequestError>> {
  const { headers, message } = input;
  const checked = checkMcpHeaders(headers, message);
  if (!checked.isOk) return checked;
  if (message.id === undefined) {
    if (!acceptedNotifications.includes(message.method)) return err(methodNotFound());
    const resolved = await resolveVirtualServer(context, input.slug);
    if (!resolved.isOk) return resolved;
    if (resolved.value === undefined) return err(notFoundError("The virtual server"));
    const refusal = await admitCaller(context, message.method);
    if (!refusal.isOk) return refusal;
    if (refusal.value !== undefined) return err(notificationRefused(refusal.value));
    return ok({ kind: "accepted" });
  }
  const read = readRequestMeta(headers, message);
  if (!read.isOk) return read;
  const meta = read.value;
  const handler = Object.hasOwn(mcpMethods, message.method) ? mcpMethods[message.method] : undefined;
  if (handler === undefined) return err(methodNotFound());
  const resolved = await resolveVirtualServer(context, input.slug);
  if (!resolved.isOk) return resolved;
  const virtualServer = resolved.value;
  if (virtualServer === undefined) return err(notFoundError("The virtual server"));
  const { id } = message;
  if (!methodsAdmittingInTheirEvaluation.includes(message.method)) {
    const refusal = await admitCaller(context, message.method);
    if (!refusal.isOk) return refusal;
    if (refusal.value !== undefined)
      return ok({ kind: "response", response: { jsonrpc: "2.0", id, error: refusal.value } });
  }
  const clientInfo = meta[META_KEYS.clientInfo];
  const answered = await handler({
    ...context,
    virtualServer,
    message: { id, method: message.method, params: message.params },
    client: {
      ...(context.caller.actingClientId === undefined
        ? {}
        : { applicationId: context.caller.actingClientId }),
      ...(clientInfo === undefined ? {} : { info: clientInfo }),
      capabilities: meta[META_KEYS.clientCapabilities],
    },
    protocolVersion: headers.protocolVersion,
    paramHeaders: headers.params,
    requestBytes: input.requestBytes,
  });
  if (!answered.isOk) return answered;
  const answer = answered.value;
  const serverInfo = {
    name: SERVER_NAME,
    title: virtualServer.attributes.name,
    version: context.build.version,
  };
  const responseOf = (outcome: IMcpOutcome): IMcpResponse => {
    if ("error" in outcome) return { jsonrpc: "2.0", id, error: outcome.error };
    // An upstream result's `_meta` is passed on, unless it is no object.
    const given = outcome.result["_meta"];
    const resultMeta = isObjectRecord(given) && !Array.isArray(given) ? given : {};
    return {
      jsonrpc: "2.0",
      id,
      result: { ...outcome.result, _meta: { ...resultMeta, [META_KEYS.serverInfo]: serverInfo } },
    };
  };
  if ("forward" in answer) {
    const { forward } = answer;
    return ok({ kind: "stream", id, run: async (stream) => responseOf(await forward(stream)) });
  }
  return ok({ kind: "response", response: responseOf(answer) });
}
