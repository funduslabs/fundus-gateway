import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "./IRequestContext.ts";

/** Whether the caller may read a part of an overview; a module provides it in `IOverviewReads`. */
export interface IReadCheck {
  /**
   * Checks the caller's permission.
   * @param context - The request, with the caller whose permission is checked.
   * @returns Whether the caller may read it, or why the check failed.
   */
  (context: IRequestContext): Promise<IResult<boolean, IRequestError>>;
}
