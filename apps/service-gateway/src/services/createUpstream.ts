import { err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { clientInfoOf } from "./clientInfoOf.ts";
import { createUpstreamClient } from "./createUpstreamClient.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { upstreamSendOf } from "./upstreamSendOf.ts";

/**
 * The client for upstream MCP servers, from `upstream` of the
 * configuration. It sends every request through the way out, which checks
 * the address it connects to (policy § 9.5 (6)).
 *
 * @param input - The configuration, the build whose version the client names, and the way out.
 * @returns The client as `upstream`, or the error of its invalid settings.
 */
export function createUpstream(
  input: Pick<IApplicationContext, "config" | "build" | "wayOut">,
): IResult<Pick<IApplicationContext, "upstream">, IError> {
  const { upstream } = input.config;
  const created = createUpstreamClient({
    send: upstreamSendOf(input.wayOut),
    isHttpAllowed: upstream.isHttpAllowed,
    clientInfo: clientInfoOf(input),
    defaults: { timeoutMs: upstream.timeout, maxResponseBytes: upstream.responseSizeLimit },
    maxima: { timeoutMs: upstream.maxTimeout, maxResponseBytes: upstream.maxResponseSizeLimit },
  });
  if (!created.isOk) return err(created.error);
  return ok({ upstream: created.value });
}
