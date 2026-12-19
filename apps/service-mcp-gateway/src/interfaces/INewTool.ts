import type { TOOL_STATUSES } from "../constants/TOOL_STATUSES.ts";

/** A discovered tool `insertTools` writes; the tenant is the transaction's. */
export interface INewTool {
  /** UUIDv7. */
  readonly id: string;
  /** The server that serves it. */
  readonly serverId: string;
  /** Its name at the server. */
  readonly name: string;
  /** The stored exposed name. */
  readonly exposedName: string;
  /** The definition as the server listed it. */
  readonly definition: Readonly<Record<string, unknown>>;
  /** SHA-256 of the definition's canonical form. */
  readonly definitionHash: string;
  /** `pending_approval`: a new tool is served only once a definition of it is approved. */
  readonly status: (typeof TOOL_STATUSES)[number];
}
