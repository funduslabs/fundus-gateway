import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IDatabaseContext } from "./IDatabaseContext.ts";
import type { IZedTokenArgs } from "./IZedTokenArgs.ts";

/**
 * Stores the ZedToken of an applied relationship change with the module's
 * record of the resource, in a transaction of the
 * message's tenant.
 */
export interface IZedTokenStore {
  (context: IDatabaseContext, input: IZedTokenArgs): Promise<IResult<void, IRequestError>>;
}
