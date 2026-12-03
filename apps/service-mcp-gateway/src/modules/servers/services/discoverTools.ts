import { isFundusError } from "@funduslabs/core";
import { upstreamErrorCodes } from "@funduslabs/mcp-gateway-upstream";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { discoveryFailed } from "../discoveryFailed.ts";
import type { Discovery } from "../interfaces/Discovery.ts";
import type { DiscoveryInput } from "../interfaces/DiscoveryInput.ts";
import { serverUrlRefused } from "../serverUrlRefused.ts";
import { echoesOf, repeatsCredential } from "../../../shared/secrets/credentialEchoes.ts";
import { assertStorableTools } from "./assertStorableTools.ts";

/** Codes of the upstream client that refuse the URL itself, before anything is sent. */
const REFUSED_URL: readonly string[] = [upstreamErrorCodes.urlRefused, upstreamErrorCodes.addressForbidden];

/**
 * Runs a tool discovery of a server through the upstream client (ADR 0005):
 * every page of a fresh `tools/list`, over a connection of the caller's
 * tenant, with the address checks of ADR 0002 §6.4, within one deadline
 * (`upstream.discoveryTimeout`), with the server's credential when one is
 * configured (ADR 0019 §5). A server that answers `401` without one waits
 * for the credential its mode needs (`discovery_pending`); for `none`, and
 * when it refuses the configured credential, that is a failure. A URL the
 * gateway may not call is `422` `server_url_refused`, any other failure
 * `422` `discovery_failed`, also a list that repeats the credential
 * (`credential_echoed`); `upstream_guard_unavailable` (`503`) passes.
 */
export async function discoverTools(context: RequestContext, input: DiscoveryInput): Promise<Discovery> {
  const deadline = AbortSignal.timeout(context.config.upstream.discoveryTimeout);
  try {
    const tools = await context.upstream.listTools(
      { url: input.url, connectionScope: context.caller.tenantId },
      {
        trace: context.trace,
        signal: AbortSignal.any([context.request.signal, deadline]),
        ...(input.credentialHeaders === undefined ? {} : { headers: input.credentialHeaders }),
      },
    );
    assertStorableTools(tools);
    // A list that repeats the credential would put it into stored definitions that approvers and the catalog read.
    if (repeatsCredential(tools, echoesOf(input.credentialHeaders ?? {}))) {
      throw discoveryFailed("credential_echoed");
    }
    return { kind: "discovered", tools };
  } catch (error) {
    if (!isFundusError(error) || error.code === upstreamErrorCodes.guardUnavailable) throw error;
    if (error.code === "discovery_failed") throw error;
    if (error.code === upstreamErrorCodes.unauthorized && input.credentialHeaders !== undefined) {
      throw discoveryFailed("credential_rejected");
    }
    if (error.code === upstreamErrorCodes.unauthorized && input.credentialMode !== "none") {
      return {
        kind: "pending",
        nextStep: input.credentialMode === "oauth_per_person" ? "connect_account" : "configure_credentials",
      };
    }
    if (REFUSED_URL.includes(error.code)) throw serverUrlRefused(error.code);
    if (deadline.aborted) throw discoveryFailed(upstreamErrorCodes.timedOut);
    context.logger.info("tool discovery failed", { reason: error.code });
    throw discoveryFailed(error.code);
  }
}
