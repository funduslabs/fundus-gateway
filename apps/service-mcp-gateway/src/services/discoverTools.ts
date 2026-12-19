import { err, type IResult, ok } from "@fundusstack/core";
import { UPSTREAM_ERROR_CODES } from "@fundusstack/mcp-gateway-upstream";
import type { RequestError } from "@fundusstack/server";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { requestErrorOfUpstream } from "../errors/requestErrorOfUpstream.ts";
import { discoveryFailed } from "../errors/discoveryFailed.ts";
import type { IDiscovery } from "../interfaces/IDiscovery.ts";
import type { IDiscoverToolsArgs } from "../interfaces/IDiscoverToolsArgs.ts";
import { serverUrlRefused } from "../errors/serverUrlRefused.ts";
import { echoesOf } from "./echoesOf.ts";
import { repeatsCredential } from "./repeatsCredential.ts";
import { assertStorableTools } from "./assertStorableTools.ts";

/** Codes of the upstream client that refuse the URL itself, before anything is sent. */
const REFUSED_URL: readonly string[] = [
  UPSTREAM_ERROR_CODES.urlRefused,
  UPSTREAM_ERROR_CODES.addressForbidden,
];

/**
 * Runs a tool discovery of a server through the upstream client:
 * every page of a fresh `tools/list`, over a connection of the caller's
 * tenant, with the address checks of upstream requests, within one deadline
 * (`upstream.discoveryTimeout`), with the server's credential when one is
 * configured. A server that answers `401` without one waits
 * for the credential its mode needs (`discovery_pending`); for `none`, and
 * when it refuses the configured credential, that is a failure. A URL the
 * gateway may not call is `422` `server_url_refused`, any other failure
 * `422` `discovery_failed`, also a list that repeats the credential
 * (`credential_echoed`); `upstream_guard_unavailable` (`503`) passes.
 *
 * @param context - The request context: caller's tenant, upstream client, trace, request signal and configuration.
 * @param input - The server's URL, its credential mode and the optional credential headers.
 * @returns The listed tools, or the next step a pending discovery waits for, or the discovery's error.
 */
export async function discoverTools(
  context: IRequestContext,
  input: IDiscoverToolsArgs,
): Promise<IResult<IDiscovery, RequestError>> {
  const deadline = AbortSignal.timeout(context.config.upstream.discoveryTimeout);
  const listed = await context.upstream.listTools(
    { url: input.url, tenantId: context.caller.tenantId },
    {
      trace: context.trace,
      signal: AbortSignal.any([context.request.signal, deadline]),
      ...(input.credentialHeaders === undefined ? {} : { headers: input.credentialHeaders }),
    },
  );
  if (listed.isOk) {
    const tools = listed.value;
    const storable = assertStorableTools(tools);
    if (!storable.isOk) return storable;
    // A list that repeats the credential would put it into stored definitions that approvers and the catalog read.
    if (repeatsCredential(tools, echoesOf(input.credentialHeaders ?? {}))) {
      return err(discoveryFailed("credential_echoed"));
    }
    return ok({ kind: "discovered", tools });
  }
  const error = listed.error;
  if (error.code === "internal" || error.code === UPSTREAM_ERROR_CODES.guardUnavailable) {
    return err(requestErrorOfUpstream(error));
  }
  if (error.code === UPSTREAM_ERROR_CODES.unauthorized && input.credentialHeaders !== undefined) {
    return err(discoveryFailed("credential_rejected"));
  }
  if (error.code === UPSTREAM_ERROR_CODES.unauthorized && input.credentialMode !== "none") {
    return ok({
      kind: "pending",
      nextStep: input.credentialMode === "oauth_per_person" ? "connect_account" : "configure_credentials",
    });
  }
  if (REFUSED_URL.includes(error.code)) return err(serverUrlRefused(error.code));
  if (deadline.aborted) return err(discoveryFailed(UPSTREAM_ERROR_CODES.timedOut));
  context.logger.debug("tool discovery failed", { reason: error.code });
  return err(discoveryFailed(error.code));
}
