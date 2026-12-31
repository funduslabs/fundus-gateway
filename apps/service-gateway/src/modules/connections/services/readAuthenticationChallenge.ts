import { randomUUID } from "node:crypto";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { buildUpstreamHeaders } from "../../../services/buildUpstreamHeaders.ts";
import { checkUpstreamUrl } from "../../../services/checkUpstreamUrl.ts";
import { clientInfoOf } from "../../../services/clientInfoOf.ts";
import { discardBody } from "../../../services/discardBody.ts";
import { upstreamMetaOf } from "../../../services/upstreamMetaOf.ts";
import { CHALLENGE_TIMEOUT_MS } from "../constants/CHALLENGE_TIMEOUT_MS.ts";

/** The method of the request: every MCP server with tools answers it, and it changes nothing. */
const METHOD = "tools/list";

/**
 * The `WWW-Authenticate` header with which a server asks for a sign-in: what
 * it answers to a request without a credential, sent through the way out for
 * the tenant. It may name the server's Protected Resource Metadata
 * (`resource_metadata`, RFC 9728 § 5.1) and the scopes to ask for, and the
 * MCP authorization specification puts that before the well-known URLs. A
 * server that asks for nothing here, redirects or does not answer has no
 * challenge: discovery then reads the well-known URLs and reports a server
 * it cannot reach.
 *
 * @param context - The request context, with the tenant, the way out and the request's signal.
 * @param serverUrl - The URL of the MCP server.
 * @returns The header's value, or `undefined` without a challenge.
 */
export async function readAuthenticationChallenge(
  context: IRequestContext,
  serverUrl: string,
): Promise<string | undefined> {
  const url = checkUpstreamUrl(serverUrl, context.config.upstream.isHttpAllowed);
  const headers = buildUpstreamHeaders({ method: METHOD });
  if (!url.isOk || !headers.isOk) return undefined;
  const answer = await context.wayOut.fetchFor(context.caller.tenantId)(url.value, {
    method: "POST",
    headers: headers.value,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: randomUUID(),
      method: METHOD,
      params: { _meta: upstreamMetaOf(clientInfoOf(context)) },
    }),
    signal: AbortSignal.any([context.request.signal, AbortSignal.timeout(CHALLENGE_TIMEOUT_MS)]),
  });
  if (!answer.isOk) return undefined;
  discardBody(answer.value);
  if (answer.value.status !== 401) return undefined;
  return answer.value.headers.get("www-authenticate") ?? undefined;
}
