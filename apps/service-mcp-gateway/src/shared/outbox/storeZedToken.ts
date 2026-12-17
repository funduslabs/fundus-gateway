import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { WrittenZedToken } from "@fundusstack/events-server";
import type { DatabaseContext } from "../database/interfaces/DatabaseContext.ts";
import type { ZedTokenStores } from "./interfaces/ZedTokenStores.ts";

/**
 * Hands the ZedToken of an applied relationship change to the module that
 * owns its resource (`<type>:<id>`, as queued). A change queued without a
 * resource has nothing to store. An unknown type throws, so the message is
 * retried and finally `dead` instead of losing the token silently.
 */
export async function storeZedToken(
  context: DatabaseContext & { readonly zedTokenStores: ZedTokenStores },
  written: WrittenZedToken,
): Promise<IResult<void, RequestError>> {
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
