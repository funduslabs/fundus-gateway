import { attempt, err, ok } from "@fundusstack/core";
import type { IToolCall } from "@fundusstack/mcp-gateway-upstream";
import { measureUpstream } from "../../../services/measureUpstream.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import { repeatsCredential } from "../../../services/repeatsCredential.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IMcpStream } from "../../../interfaces/IMcpStream.ts";
import type { IToolCallForwarding } from "../interfaces/IToolCallForwarding.ts";
import type { IUpstreamToolAnswer } from "../interfaces/IUpstreamToolAnswer.ts";

/**
 * Sends an admitted call to its upstream server and releases its credential
 * afterwards, whatever the answer (step 3 of `callTool`). Progress the
 * upstream server reports is relayed to the client unless it repeats the
 * credential.
 *
 * @param context - The MCP request's context with the upstream client, caller and trace.
 * @param forwarding - The call, its credential, `Mcp-Param-*` headers and secrets not to repeat.
 * @param stream - The client's event stream, which relays progress and aborts when the client goes away.
 * @returns The upstream answer and how long it took.
 */
export async function askUpstreamTool(
  context: IMcpRequestContext,
  forwarding: IToolCallForwarding,
  stream: IMcpStream,
): Promise<IUpstreamToolAnswer> {
  const { call, credential } = forwarding;
  const { tool } = call;
  const started = performance.now();
  // A dynamic secret's lease ends with the upstream call.
  const answered = await attempt(() =>
    measureUpstream(context.telemetry, { method: "tools/call" }, () =>
      context.upstream.callTool(
        { url: tool.serverUrl, tenantId: context.caller.tenantId },
        upstreamCallOf(forwarding, stream),
        { headers: credential.headers, trace: context.trace, signal: stream.signal },
      ),
    ),
  );
  // The secret sources still throw (FUN-261).
  const released = await attempt(() => credential.release());
  const upstreamDurationMs = Math.round(performance.now() - started);
  if (!answered.isOk) return { answered: err(requestErrorOf(answered.error)), upstreamDurationMs };
  if (!released.isOk) return { answered: err(requestErrorOf(released.error)), upstreamDurationMs };
  return { answered: ok(answered.value), upstreamDurationMs };
}

/**
 * The call as the upstream client sends it.
 *
 * @param forwarding - The call, its `Mcp-Param-*` headers and secrets not to repeat.
 * @param stream - The client's event stream that progress is relayed to.
 * @returns The tool's name, arguments, headers and, with a progress token, the relay of progress.
 */
function upstreamCallOf(forwarding: IToolCallForwarding, stream: IMcpStream): IToolCall {
  const { call, paramHeaders, echoes } = forwarding;
  return {
    name: call.tool.name,
    arguments: call.arguments,
    paramHeaders,
    // The gateway relays no input requests yet, so it declares no capability upstream.
    clientCapabilities: {},
    ...(call.progressToken === undefined
      ? {}
      : {
          progressToken: call.progressToken,
          onProgress: (progress) => {
            // A progress message that repeats the credential is dropped, never relayed.
            if (!repeatsCredential(progress, echoes)) stream.notify("notifications/progress", progress);
          },
        }),
  };
}
