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
}
