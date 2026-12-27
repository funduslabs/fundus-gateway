import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { credentialHeadersOf } from "../../../services/credentialHeadersOf.ts";
import { discoverTools } from "../../../services/discoverTools.ts";
import { waitsForCredential } from "./waitsForCredential.ts";
import { serversAttributesSchema } from "../schemas/serversAttributesSchema.ts";

/**
 * Checks a requested credential of `updateServerCredentials` before anything
 * is written: it must resolve for the server's tenant now, and a server waiting for its credential is
 * discovered with it. The resolved value is dropped. Returns the discovery, `undefined` without one or when the
 * credential is removed.
 *
 * @param context - The request, with the caller's tenant and the client of the platform's secrets.
 * @param input - The server's row as it is and the requested credential, `null` to remove it.
 * @returns The discovery or undefined, or the error of resolving the credential or of the discovery.
 */
export async function checkRequestedCredential(
  context: IRequestContext,
  input: { readonly current: IServerRow; readonly requested: IServerCredential | null },
): Promise<IResult<IDiscovery | undefined, IRequestError>> {
  const { current, requested } = input;
  if (requested === null) return ok(undefined);
  const credential = await credentialHeadersOf(context, {
    tenantId: context.caller.tenantId,
    credential: requested,
    signal: context.request.signal,
  });
  if (!credential.isOk) return credential;
  if (!waitsForCredential(current)) return ok(undefined);
  return discoverTools(context, {
    url: current.url,
    credentialMode: serversAttributesSchema.shape.credentialMode.parse(current.credentialMode),
    credentialHeaders: credential.value.headers,
  });
}
