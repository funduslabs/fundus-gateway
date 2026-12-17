import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { DatabaseContext } from "../../database/interfaces/DatabaseContext.ts";
import type { ZedTokenInput } from "./ZedTokenInput.ts";

/**
 * Stores the ZedToken of an applied relationship change with the module's
 * record of the resource, in a transaction of the
 * message's tenant.
 */
export type ZedTokenStore = (
  context: DatabaseContext,
  input: ZedTokenInput,
) => Promise<IResult<void, RequestError>>;
