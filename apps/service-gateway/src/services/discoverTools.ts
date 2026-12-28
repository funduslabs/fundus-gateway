import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamTool } from "../interfaces/IUpstreamTool.ts";
import { UPSTREAM_ERROR_CODES } from "../errors/UPSTREAM_ERROR_CODES.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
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
 * The discovered tools, unless one cannot be stored or the list repeats the
 * credential, which would put it into stored definitions that approvers and the catalog read.
 *
 * @param tools - The listed tools.
 * @param credentialHeaders - The credential headers sent, if any.
 * @returns The discovery, or `discovery_failed`.
 */
function discoveredOf(
  tools: readonly IUpstreamTool[],
  credentialHeaders: Readonly<Record<string, string>> | undefined,
): IResult<IDiscovery, IRequestError> {
  const storable = assertStorableTools(tools);
  if (!storable.isOk) return storable;
  if (repeatsCredential(tools, echoesOf(credentialHeaders ?? {}))) {
    return err(discoveryFailed("credential_echoed"));
  }
  return ok({ kind: "discovered", tools });
}

/**
 * The outcome of a refused `401`: a failure when the configured credential
 * was refused or the mode needs none, else the next step the discovery waits for.
 *
 * @param input - The server's credential mode and the credential headers sent, if any.
 * @returns The pending discovery, or `credential_rejected`; `undefined` for a mode without a credential.
 */
function unauthorizedOf(input: IDiscoverToolsArgs): IResult<IDiscovery, IRequestError> | undefined {
  if (input.credentialHeaders !== undefined) return err(discoveryFailed("credential_rejected"));
  if (input.credentialMode === "none") return undefined;
  return ok({
    kind: "pending",
    nextStep: input.credentialMode === "oauth_per_person" ? "connect_account" : "configure_credentials",
  });
}

/**
 * The JSON-RPC error code and HTTP status an upstream error reports, for the log of whoever drops the discovery's error.
 *
 * @param error - The upstream client's error.
 * @returns `rpcErrorCode` and `httpStatus`, each where the error has one.
 */
function upstreamFactsOf(error: IUpstreamError): Record<string, number> {
  const code = error.details?.["code"];
  const status = error.details?.["status"];
  return {
    ...(typeof code === "number" ? { rpcErrorCode: code } : {}),
    ...(typeof status === "number" ? { httpStatus: status } : {}),
  };
}

/**
 * The outcome of a failed list.
 *
 * @param input - The server's credential mode and the credential headers sent, if any.
 * @param failure - The upstream client's error and the discovery's deadline.
 * @returns The pending discovery, or the discovery's error.
 */
function failedOf(
  input: IDiscoverToolsArgs,
  failure: { readonly error: IUpstreamError; readonly deadline: AbortSignal },
): IResult<IDiscovery, IRequestError> {
  const { error } = failure;
  if (error.code === "internal" || error.code === UPSTREAM_ERROR_CODES.guardUnavailable) {
    return err(requestErrorOfUpstream(error));
  }
  const unauthorized = error.code === UPSTREAM_ERROR_CODES.unauthorized ? unauthorizedOf(input) : undefined;
  if (unauthorized !== undefined) return unauthorized;
  if (REFUSED_URL.includes(error.code)) return err(serverUrlRefused(error.code));
  if (failure.deadline.aborted) return err(discoveryFailed(UPSTREAM_ERROR_CODES.timedOut));
  return err(discoveryFailed(error.code, upstreamFactsOf(error)));
}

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
): Promise<IResult<IDiscovery, IRequestError>> {
  const deadline = AbortSignal.timeout(context.config.upstream.discoveryTimeout);
  const listed = await context.upstream.listTools(
    { url: input.url, tenantId: context.caller.tenantId },
    {
      trace: context.trace,
      signal: AbortSignal.any([context.request.signal, deadline]),
      ...(input.credentialHeaders === undefined ? {} : { headers: input.credentialHeaders }),
    },
  );
  if (listed.isOk) return discoveredOf(listed.value, input.credentialHeaders);
  return failedOf(input, { error: listed.error, deadline });
}
