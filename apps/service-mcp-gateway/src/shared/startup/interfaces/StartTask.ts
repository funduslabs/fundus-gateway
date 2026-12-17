import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ApplicationContext } from "../../interfaces/ApplicationContext.ts";

/** Work a module runs once after the start migrated the database, tried again until it succeeds. */
export interface StartTask {
  /** Its name in the log. */
  readonly name: string;
  /** The work; a failure is logged and the task tried again. */
  run(context: ApplicationContext): Promise<IResult<void, RequestError>>;
}
