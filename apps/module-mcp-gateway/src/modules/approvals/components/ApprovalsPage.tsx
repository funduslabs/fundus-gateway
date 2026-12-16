import type { Approval } from "@fundusstack/mcp-gateway-sdk";
import { useApprovals } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Badge,
  Button,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  Link,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { approvalKindOf, ApprovalSubject } from "./ApprovalSubject.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.approvals`. */
const INBOX = "pages.approvals";

/** The status filters of the inbox, with the statuses each matches. */
const statusFilters = {
  pending: ["pending"],
  decided: ["approved", "rejected"],
  closed: ["withdrawn", "expired"],
  all: undefined,
} as const satisfies Record<string, readonly Approval["status"][] | undefined>;

type StatusFilter = keyof typeof statusFilters;

/** `/mcp-gateway/approvals`: the approval requests of servers and tool definitions, pending ones first. */
export function ApprovalsPage() {
  return (
    <ConsolePage area={consoleAreas.approvals} textKey="approvals">
      <ApprovalList />
    </ConsolePage>
  );
}

/**
 * The requests, newest first, a page at a time: what is to be approved,
 * who asked and why, and when. Pending ones by default.
 */
function ApprovalList() {
  const i18n = useI18n();
  const path = useConsolePath();
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const statuses = statusFilters[status];
  const approvals = useApprovals({
    sort: "-createdAt",
    ...(statuses === undefined ? {} : { filter: { status: statuses } }),
    ...(after === undefined ? {} : { after }),
  });
  const page = approvals.data;
  return (
    <>
      <SegmentedControl
        aria-label={i18n.t(`${INBOX}.filterStatus`)}
        value={status}
        onValueChange={(value) => {
          setStatus(value as StatusFilter);
          setCursors([undefined]);
        }}
      >
        {Object.keys(statusFilters).map((filter) => (
          <SegmentedControlItem key={filter} value={filter}>
            {i18n.t(`${INBOX}.filter.${filter}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {approvals.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${INBOX}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void approvals.refetch()}>
              {i18n.t(`${INBOX}.retry`)}
            </Button>
          }
        >
          {i18n.t(`${INBOX}.loadFailedDescription`)}
        </Alert>
      ) : page !== undefined && page.items.length === 0 && status === "pending" && after === undefined ? (
        <EmptyState
          icon={<NavigationIcon name="circle-check" />}
          title={i18n.t(`${INBOX}.emptyTitle`)}
          description={i18n.t(`${INBOX}.emptyDescription`)}
        />
      ) : (
        <DataTable
          columns={columns(i18n, path)}
          rows={page?.items ?? []}
          getRowId={(row) => row.id}
          caption={i18n.t(`${INBOX}.caption`)}
          isLoading={approvals.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${INBOX}.noResults`)}</Text>}
        />
      )}
      {cursors.length === 1 && page?.after === undefined ? null : (
        <nav aria-label={i18n.t(`${INBOX}.pages`)}>
          <Button
            variant="secondary"
            disabled={cursors.length === 1}
            onClick={() => setCursors((current) => current.slice(0, -1))}
          >
            {i18n.t(`${INBOX}.previousPage`)}
          </Button>{" "}
          <Button
            variant="secondary"
            disabled={page?.after === undefined}
            onClick={() => setCursors((current) => [...current, page?.after])}
          >
            {i18n.t(`${INBOX}.nextPage`)}
          </Button>
        </nav>
      )}
    </>
  );
}

/** The tone of a request's status. */
const statusTone = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  withdrawn: "neutral",
  expired: "neutral",
} as const satisfies Record<Approval["status"], string>;

/** The columns of the inbox: what, who, why, when and the status. */
function columns(i18n: ConsoleI18n, path: ReturnType<typeof useConsolePath>): IDataTableColumn<Approval>[] {
  return [
    {
      id: "what",
      header: i18n.t(`${INBOX}.columnWhat`),
      cell: (row) => (
        <>
          <Link asChild>
            <RouterLink to={path(consoleAreas.approvals, row.id)}>
              {i18n.t(`${INBOX}.kind.${approvalKindOf(row)}`)}
            </RouterLink>
          </Link>{" "}
          <ApprovalSubject approval={row} />
        </>
      ),
    },
    {
      id: "who",
      header: i18n.t(`${INBOX}.columnWho`),
      cell: (row) => <PrincipalName principal={row.requester} />,
    },
    {
      id: "why",
      header: i18n.t(`${INBOX}.columnWhy`),
      cell: (row) => (
        <>
          {row.reason}
          {row.warnings.map((warning) => (
            <span key={warning}>
              {" "}
              <Badge tone="warning">{i18n.t(`${INBOX}.warning.${warning}`)}</Badge>
            </span>
          ))}
        </>
      ),
    },
    {
      id: "when",
      header: i18n.t(`${INBOX}.columnWhen`),
      cell: (row) => <time dateTime={row.createdAt}>{i18n.formatRelativeTime(row.createdAt)}</time>,
    },
    {
      id: "status",
      header: i18n.t(`${INBOX}.columnStatus`),
      cell: (row) => <Badge tone={statusTone[row.status]}>{i18n.t(`${INBOX}.status.${row.status}`)}</Badge>,
    },
  ];
}
