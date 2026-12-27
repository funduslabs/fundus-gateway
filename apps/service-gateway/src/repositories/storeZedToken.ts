import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IWrittenZedToken } from "@fundusstack/server-sdk/events";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IZedTokenStores } from "../interfaces/IZedTokenStores.ts";

/**
 * Hands the ZedToken of an applied relationship change to the module that
 * owns its resource (`<type>:<id>`, as queued). A change queued without a
 * resource has nothing to store. An unknown type is an error, so the message is
 * retried and finally `dead` instead of losing the token silently.
 *
 * @param context - The database context with the ZedToken store of each resource type.
 * @param written - The applied change's tenant, resource and ZedToken.
 * @returns Nothing once stored or without a resource, `internal` for an unknown type, or the store's error.
 */
export async function storeZedToken(
  context: IDatabaseContext & { readonly zedTokenStores: IZedTokenStores },
  written: IWrittenZedToken,
): Promise<IResult<void, IRequestError>> {
  if (written.resource === undefined) return ok(undefined);
  const separator = written.resource.lastIndexOf(":");
  const type = written.resource.slice(0, separator);
  const store = separator > 0 ? context.zedTokenStores[type] : undefined;
  if (store === undefined) {
    return err({
      code: "internal",
      detail: "The request could not be completed.",
      cause: new Error(`No ZedToken store for the resource type "${type}".`),
    });
  }
  return store(context, {
    tenantId: written.tenantId,
    resourceId: written.resource.slice(separator + 1),
    zedToken: written.zedToken,
  });
}
