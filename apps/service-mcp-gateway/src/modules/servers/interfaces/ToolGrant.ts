import type { Grantee } from "./Grantee.ts";

/** `call` on one tool for one user or team. */
export interface ToolGrant {
  readonly toolId: string;
  readonly subject: Grantee;
}
