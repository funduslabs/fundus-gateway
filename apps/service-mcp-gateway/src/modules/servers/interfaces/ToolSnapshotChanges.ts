import type { NewTool } from "../../../interfaces/NewTool.ts";
import type { ToolRow } from "../../../interfaces/ToolRow.ts";

/** How a server's stored tools follow a new discovery, by upstream name. */
export interface ToolSnapshotChanges {
  /** Tools the server did not list before; they get new ids and exposed names. */
  readonly added: readonly NewTool[];
  /** Stored tools the server lists again, with their new definition; id and exposed name stay. */
  readonly kept: readonly {
    readonly id: string;
    readonly definition: Readonly<Record<string, unknown>>;
    readonly definitionHash: string;
  }[];
  /** Stored tools the server no longer lists. */
  readonly removed: readonly ToolRow[];
}
