import { Badge, Code, type IDataTableColumn } from "@fundusstack/module-sdk/components";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import type { INamedSelection } from "../interfaces/INamedSelection.ts";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * The columns of the names preview: the name clients see, its server, and whether it collides.
 * @param i18n The console's texts.
 * @param colliding The names that more than one selected tool uses.
 * @returns The columns.
 */
export function virtualServerNameColumns(
  i18n: IConsoleI18n,
  colliding: ReadonlySet<string>,
): IDataTableColumn<INamedSelection>[] {
  return [
    {
      id: "exposedName",
      header: i18n.fixed(`${FORM}.columnExposedName`),
      cell: (row) => <Code>{row.exposedName}</Code>,
    },
    { id: "server", header: i18n.fixed(`${FORM}.columnServer`), cell: (row) => row.serverName },
    {
      id: "collision",
      header: i18n.fixed(`${FORM}.columnCheck`),
      cell: (row) =>
        colliding.has(row.exposedName) ? (
          <Badge tone="danger">{i18n.fixed(`${FORM}.collision`)}</Badge>
        ) : (
          <Badge tone="success">{i18n.fixed(`${FORM}.unique`)}</Badge>
        ),
    },
  ];
}
