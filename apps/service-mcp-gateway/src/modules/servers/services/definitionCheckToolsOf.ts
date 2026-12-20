import { err, type IResult, ok } from "@fundusstack/core";
import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { IRequestError } from "@fundusstack/server";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { measureUpstream } from "../../../services/measureUpstream.ts";
import { requestErrorOfUpstream } from "../../../errors/requestErrorOfUpstream.ts";
import type { ICredentialHeaders } from "../../../interfaces/ICredentialHeaders.ts";
import type { IPersonalCredentialHeadersOf } from "../../../interfaces/IPersonalCredentialHeadersOf.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { echoesOf } from "../../../services/echoesOf.ts";
import { repeatsCredential } from "../../../services/repeatsCredential.ts";
import { assertStorableTools } from "../../../services/assertStorableTools.ts";
import { credentialHeadersOf } from "../../../services/credentialHeadersOf.ts";

/**
 * The tools a definition check lists, with the credential of
 * `checkHeadersOf`, which is released after the listing: a list the gateway
 * cannot store, or that repeats the credential, is a failure like one that
 * was not answered.
 *
 * @param context - The application, with its configuration, upstream client and secret providers.
 * @param input - The server's row and what gives the registrant's connection for `oauth_per_person`.
 * @returns The listed tools, or the error of the credential, the listing or the check of the list.
 */
export async function definitionCheckToolsOf(
  context: IApplicationContext,
  input: {
    readonly server: IServerRow;
    readonly personalCredentialHeadersOf: IPersonalCredentialHeadersOf | undefined;
  },
): Promise<IResult<readonly IUpstreamTool[], IRequestError>> {
  const { server } = input;
  const signal = AbortSignal.timeout(context.config.upstream.discoveryTimeout);
  const credential = await checkHeadersOf(context, { ...input, signal });
  if (!credential.isOk) return credential;
  const headers = credential.value?.headers;
  const listed = await measureUpstream(context.telemetry, { method: "tools/list" }, () =>
    context.upstream.listTools(
      { url: server.url, tenantId: server.tenantId },
      { signal, ...(headers === undefined ? {} : { headers }) },
    ),
  );
  // A dynamic secret lives only as long as the listing.
  await credential.value?.release();
  if (!listed.isOk) return err(requestErrorOfUpstream(listed.error));
  const tools = listed.value;
  const storable = assertStorableTools(tools);
  if (!storable.isOk) return storable;
  // A list that repeats the credential is never stored: approvers and the catalog read the definitions.
  if (repeatsCredential(tools, echoesOf(headers ?? {}))) {
    return err({ code: "credential_echoed", detail: "The tool list repeated the credential." });
  }
  return ok(tools);
}

/** The credential of a check, to release after it: the configured one, the registrant's connection, or none. */
async function checkHeadersOf(
  context: IApplicationContext,
  input: {
    readonly server: IServerRow;
    readonly signal: AbortSignal;
    readonly personalCredentialHeadersOf: IPersonalCredentialHeadersOf | undefined;
  },
): Promise<IResult<ICredentialHeaders | undefined, IRequestError>> {
  const { server, signal } = input;
  if (server.credentialMode === "oauth_per_person") {
    const headers = await input.personalCredentialHeadersOf?.(context, {
      tenantId: server.tenantId,
      principalId: server.registeredById,
      server: { id: server.id, url: server.url, configuredAt: server.credentialUpdatedAt },
      signal,
    });
    if (headers === undefined || !headers.isOk) return headers ?? ok(undefined);
    return ok(headers.value === undefined ? undefined : { headers: headers.value, release: async () => {} });
  }
  const credential = serverCredentialOf(server);
  return credential === undefined
    ? ok(undefined)
    : credentialHeadersOf(context, {
        tenantId: server.tenantId,
        server,
        mode: server.credentialMode,
        credential,
        signal,
      });
}
