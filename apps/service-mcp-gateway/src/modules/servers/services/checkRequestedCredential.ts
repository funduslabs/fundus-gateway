import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import type { credentialModes } from "../../../constants/credentialModes.ts";
import type { Discovery } from "../../../interfaces/Discovery.ts";
import type { ServerCredential } from "../../../interfaces/ServerCredential.ts";
import type { ServerRow } from "../../../interfaces/ServerRow.ts";
import { assertResolvable } from "./assertResolvable.ts";
import { credentialHeadersOf } from "../../../services/credentialHeadersOf.ts";
import { discoverTools } from "../../../services/discoverTools.ts";
import { waitsForCredential } from "./waitsForCredential.ts";

/**
 * Checks a requested credential of `updateServerCredentials` before anything
 * is written: a reference must resolve for the server's tenant now
 * (`assertResolvable`), and a server waiting for its credential is
 * discovered with it. The resolved value is dropped, a dynamic secret's
 * lease revoked. Returns the discovery, `undefined` without one or when the
 * credential is removed.
 */
export async function checkRequestedCredential(
  context: RequestContext,
  input: { readonly current: ServerRow; readonly requested: ServerCredential | null },
): Promise<IResult<Discovery | undefined, RequestError>> {
  const { current, requested } = input;
  if (requested === null) return ok(undefined);
  if (requested.reference !== null) {
    const resolvable = assertResolvable(context, current.credentialMode, requested.reference);
    if (!resolvable.isOk) return resolvable;
  }
  const credential = await credentialHeadersOf(context, {
    tenantId: context.caller.tenantId,
    server: current,
    mode: current.credentialMode,
    credential: requested,
    signal: context.request.signal,
  });
  if (!credential.isOk) return credential;
  const discovered = waitsForCredential(current)
    ? await discoverTools(context, {
        url: current.url,
        credentialMode: current.credentialMode as (typeof credentialModes)[number],
        credentialHeaders: credential.value.headers,
      })
    : ok(undefined);
  // A dynamic secret issued for this check lives only as long as it.
  await credential.value.release();
  return discovered;
}
