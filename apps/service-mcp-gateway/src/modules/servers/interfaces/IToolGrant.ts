import type { IGrantee } from "./IGrantee.ts";

/** `call` on one tool for one user or team. */
export interface IToolGrant {
  /** The ID of the tool that may be called. */
  readonly toolId: string;
  /** The user or team that may call the tool. */
  readonly subject: IGrantee;
}
