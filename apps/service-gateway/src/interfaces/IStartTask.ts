import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "./IApplicationContext.ts";

/** Work a module runs once after the start migrated the database, tried again until it succeeds. */
export interface IStartTask {
  /** Its name in the log. */
  readonly name: string;
  /** The work; a failure is logged and the task tried again. */
  run(context: IApplicationContext): Promise<IResult<void, IRequestError>>;
}
