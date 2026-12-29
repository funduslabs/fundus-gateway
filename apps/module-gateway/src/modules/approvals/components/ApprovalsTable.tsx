import type { IApproval } from "@fundusstack/gateway-sdk";
import { Badge, DataTable, type IDataTableColumn, Link, Text } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { approvalReasonOf } from "../../../services/approvalReasonOf.ts";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { APPROVAL_STATUS_TONE } from "../constants/APPROVAL_STATUS_TONE.ts";
import type { IApprovalsTableProps } from "../interfaces/IApprovalsTableProps.ts";
import { approvalKindOf } from "../services/approvalKindOf.ts";
import { ApprovalSubject } from "./ApprovalSubject.tsx";

/** Texts of `pages.approvals`. */
const INBOX = "pages.approvals";

/**
 * The table of the inbox: what is to be approved, who asked and why, when, and the status.
 * @param props The requests of a page of the inbox.
 * @returns The table.
 */
export function ApprovalsTable({ rows, isLoading }: IApprovalsTableProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  return (
    <DataTable
      columns={columns(i18n, path)}
      rows={rows}
      getRowId={(row) => row.id}
      caption={i18n.t(`${INBOX}.caption`)}
      isLoading={isLoading}
      emptyState={<Text tone="muted">{i18n.fixed(`${INBOX}.noResults`)}</Text>}
    />
  );
}

/** The columns of the inbox: what, who, why, when and the status. */
function columns(i18n: IConsoleI18n, path: ReturnType<typeof useConsolePath>): IDataTableColumn<IApproval>[] {
  return [
    {
      id: "what",
      header: i18n.fixed(`${INBOX}.columnWhat`),
      cell: (row) => <What approval={row} path={path} />,
    },
    {
      id: "who",
      header: i18n.fixed(`${INBOX}.columnWho`),
      cell: (row) => <PrincipalName principal={row.requester} />,
    },
    {
      id: "why",
      header: i18n.fixed(`${INBOX}.columnWhy`),
      cell: (row) => (
        <ProseCell>
          <Why approval={row} />
        </ProseCell>
      ),
    },
    {
      id: "when",
      header: i18n.fixed(`${INBOX}.columnWhen`),
      cell: (row) => <time dateTime={row.createdAt}>{i18n.formatRelativeTime(row.createdAt)}</time>,
    },
    {
      id: "status",
      header: i18n.fixed(`${INBOX}.columnStatus`),
      cell: (row) => (
        <Badge tone={APPROVAL_STATUS_TONE[row.status]}>{i18n.fixed(`${INBOX}.status.${row.status}`)}</Badge>
      ),
    },
  ];
}

/** What is to be approved, as the link to the request. */
function What({
  approval,
  path,
}: {
  readonly approval: IApproval;
  readonly path: ReturnType<typeof useConsolePath>;
}) {
  const i18n = useI18n();
  return (
    <ProseCell>
      <Link asChild>
        <RouterLink to={path(consoleAreas.approvals, approval.id)}>
          {i18n.fixed(`${INBOX}.kind.${approvalKindOf(approval)}`)}
        </RouterLink>
      </Link>{" "}
      <ApprovalSubject approval={approval} />
    </ProseCell>
  );
}

/** The reason of a request with its warnings. */
function Why({ approval }: { readonly approval: IApproval }) {
  const i18n = useI18n();
  return (
    <>
      {approvalReasonOf(i18n, approval.reason)}
      {approval.warnings.map((warning) => (
        <span key={warning}>
          {" "}
          <Badge tone="warning">{i18n.fixed(`${INBOX}.warning.${warning}`)}</Badge>
        </span>
      ))}
    </>
  );
}
