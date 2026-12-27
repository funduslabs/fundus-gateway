import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Badge,
  Code,
  DataTable,
  type IDataTableColumn,
  Link,
  Text,
} from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { REIDENTIFICATION_TONE } from "../constants/REIDENTIFICATION_TONE.ts";
import type { IReidentificationsTableProps } from "../interfaces/IReidentificationsTableProps.ts";
import { reidentificationNextActionOf } from "../services/reidentificationNextActionOf.ts";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";

/** Texts of `pages.reidentifications`. */
const INBOX = "pages.reidentifications";

/**
 * The table of the inbox: the pseudonym, who asked and why, when, the status and what the session is to do.
 * @param props The requests of a page of the inbox of re-identifications.
 * @returns The table.
 */
export function ReidentificationsTable({ rows, isLoading }: IReidentificationsTableProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <DataTable
      columns={columns(i18n, path)}
      rows={rows}
      getRowId={(row) => row.id}
      caption={i18n.t(`${INBOX}.caption`)}
      isLoading={isLoading}
      emptyState={<Text tone="muted">{i18n.t(`${INBOX}.noResults`)}</Text>}
    />
  );
}

/** The columns: the pseudonym, who asked and why, when, the status and what the session is to do. */
function columns(
  i18n: IConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
): IDataTableColumn<IReidentification>[] {
  return [
    {
      id: "pseudonym",
      header: i18n.t(`${INBOX}.columnPseudonym`),
      cell: (row) => (
        <Link asChild>
          <RouterLink
            to={path(consoleAreas.audit, "reidentifications", row.id)}
            aria-label={i18n.t(`${INBOX}.open`, { pseudonym: row.pseudonym })}
          >
            <Code>{row.pseudonym}</Code>
          </RouterLink>
        </Link>
      ),
    },
    {
      id: "requester",
      header: i18n.t(`${INBOX}.columnRequester`),
      cell: (row) => <PrincipalName principal={row.requester} />,
    },
    {
      id: "reason",
      header: i18n.t(`${INBOX}.columnReason`),
      cell: (row) => <ProseCell>{row.reason}</ProseCell>,
    },
    {
      id: "createdAt",
      header: i18n.t(`${INBOX}.columnCreated`),
      cell: (row) => <time dateTime={row.createdAt}>{i18n.formatRelativeTime(row.createdAt)}</time>,
    },
    { id: "status", header: i18n.t(`${INBOX}.columnStatus`), cell: (row) => <Status request={row} /> },
  ];
}

/** The status of a request and what the session is to do about it. */
function Status({ request }: { readonly request: IReidentification }) {
  const i18n = useI18n();
  const { principal } = usePlatform();
  const action = reidentificationNextActionOf(request, principal.id);
  return (
    <>
      <Badge tone={REIDENTIFICATION_TONE[request.status]}>
        {i18n.t(`${INBOX}.status.${request.status}`)}
      </Badge>
      {action === undefined ? null : (
        <>
          {" "}
          <Text tone="muted">{i18n.t(`${INBOX}.action.${action}`)}</Text>
        </>
      )}
    </>
  );
}
