import { type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { assertResolvable } from "./assertResolvable.ts";
import { credentialHeadersOf } from "../../../services/credentialHeadersOf.ts";
import { discoverTools } from "../../../services/discoverTools.ts";
import { waitsForCredential } from "./waitsForCredential.ts";
import { serversAttributesSchema } from "../schemas/serversAttributesSchema.ts";

/**
 * Checks a requested credential of `updateServerCredentials` before anything
 * is written: a reference must resolve for the server's tenant now
 * (`assertResolvable`), and a server waiting for its credential is
 * discovered with it. The resolved value is dropped, a dynamic secret's
 * lease revoked. Returns the discovery, `undefined` without one or when the
 * credential is removed.
 *
 * @param context - The request, with the caller's tenant and the secret providers.
 * @param input - The server's row as it is and the requested credential, `null` to remove it.
 * @returns The discovery or undefined, or the error of resolving the credential or of the discovery.
 */
export async function checkRequestedCredential(
  context: IRequestContext,
  input: { readonly current: IServerRow; readonly requested: IServerCredential | null },
): Promise<IResult<IDiscovery | undefined, IRequestError>> {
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
        credentialMode: serversAttributesSchema.shape.credentialMode.parse(current.credentialMode),
        credentialHeaders: credential.value.headers,
      })
    : ok(undefined);
  // A dynamic secret issued for this check lives only as long as it.
  await credential.value.release();
  return discovered;
}
