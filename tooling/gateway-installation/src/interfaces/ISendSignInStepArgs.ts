import type { CookieJar } from "../CookieJar.ts";

/** One step of a sign-in (`sendSignInStep` of `signIn`). */
export interface ISendSignInStepArgs {
  /** The browser of the sign-in. */
  readonly jar: CookieJar;
  /** The path of the step at the installation's origin. */
  readonly path: string;
  /** The JSON:API document of the step. */
  readonly body: unknown;
  /** The HTTP status the step answers with. */
  readonly status: number;
  /** The step, for the message of an error. */
  readonly what: string;
}
