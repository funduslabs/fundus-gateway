import type { toolStatuses } from "../serverConstants.ts";

/** A discovered tool `insertTools` writes; the tenant is the transaction's. */
export interface NewTool {
  /** `tol_…`. */
  readonly id: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** Its name at the server. */
  readonly name: string;
  /** The stored exposed name (ADR 0002 §3.3, §3.4). */
  readonly exposedName: string;
  /** The definition as the server listed it. */
  readonly definition: Readonly<Record<string, unknown>>;
  /** SHA-256 of the definition's canonical form (ADR 0013 §1). */
  readonly definitionHash: string;
  /** `pending_approval`: a new tool is served only once a definition of it is approved. */
  readonly status: (typeof toolStatuses)[number];
}
