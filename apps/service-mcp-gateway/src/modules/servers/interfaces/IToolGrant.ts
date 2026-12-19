import type { IGrantee } from "./IGrantee.ts";

/** `call` on one tool for one user or team. */
export interface IToolGrant {
  readonly toolId: string;
  readonly subject: IGrantee;
}
