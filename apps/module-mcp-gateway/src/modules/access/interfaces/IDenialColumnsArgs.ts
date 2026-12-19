import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { IDenialRange } from "./IDenialRange.ts";

/** What the columns of the would-be denials are built from. */
export interface IDenialColumnsArgs {
  /** The console's texts and formatters for the headers and cells. */
  readonly i18n: IConsoleI18n;
  /** The name of a server by its id. */
  readonly serverName: (id: string) => string;
  /** The range counted, for the links to the audit records. */
  readonly range: IDenialRange;
  /** Whether the session may open a server's access. */
  readonly canLinkServers: boolean;
}
