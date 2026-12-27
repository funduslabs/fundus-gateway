import type { INewTool } from "../../../interfaces/INewTool.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";

/** How a server's stored tools follow a new discovery, by upstream name. */
export interface IToolSnapshotChanges {
  /** Tools the server did not list before; they get new ids and exposed names. */
  readonly added: readonly INewTool[];
  /** Stored tools the server lists again, with their new definition; id and exposed name stay. */
  readonly kept: readonly {
    readonly id: string;
    readonly definition: Readonly<Record<string, unknown>>;
    readonly definitionHash: string;
  }[];
  /** Stored tools the server no longer lists. */
  readonly removed: readonly IToolRow[];
}
