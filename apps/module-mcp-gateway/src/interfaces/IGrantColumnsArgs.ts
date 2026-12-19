import type { IConsoleI18n } from "./IConsoleI18n.ts";
import type { IConsoleArea } from "./IConsoleArea.ts";
import type { IGrantsTableProps } from "./IGrantsTableProps.ts";

/** What the columns of the table of grants are built from. */
export interface IGrantColumnsArgs {
  /** The console's texts and formatters for the headers and cells. */
  readonly i18n: IConsoleI18n;
  /** Builds the console's paths, as `useConsolePath` does. */
  readonly path: (area: IConsoleArea, ...segments: readonly string[]) => string;
  /** The tools the grants may name. */
  readonly tools: IGrantsTableProps["tools"];
  /** The servers the grants are on, for a column of their own. */
  readonly servers: IGrantsTableProps["servers"];
  /** Whether the session may revoke grants. */
  readonly canManage: boolean;
}
