import { useApprovals } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
} from "@fundusstack/ui";
import { type Dispatch, type SetStateAction, useState } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { approvalStatusFilters } from "../constants/approvalStatusFilters.ts";
import type { ApprovalStatusFilter } from "../interfaces/ApprovalStatusFilter.ts";
import { ApprovalsTable } from "./ApprovalsTable.tsx";

/** Texts of `pages.approvals`. */
const INBOX = "pages.approvals";

/** The cursors of the pages read so far; `undefined` for the first page. */
type Cursors = readonly (string | undefined)[];

/**
 * `/mcp-gateway/approvals`: the approval requests of servers and tool definitions, pending ones first.
 * @returns The page.
 */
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
  const [status, setStatus] = useState<ApprovalStatusFilter>("pending");
  const [cursors, setCursors] = useState<Cursors>([undefined]);
  const after = cursors.at(-1);
  const statuses = approvalStatusFilters[status];
  const approvals = useApprovals({
    sort: "-createdAt",
    ...(statuses === undefined ? {} : { filter: { status: statuses } }),
    ...(after === undefined ? {} : { after }),
  });
  const page = approvals.data;
  const filter = (value: ApprovalStatusFilter) => {
    setStatus(value);
    setCursors([undefined]);
  };
  return (
    <>
      <StatusControl status={status} onChange={filter} />
      {approvals.isError ? (
        <LoadFailed onRetry={() => void approvals.refetch()} />
      ) : page !== undefined && page.items.length === 0 && status === "pending" && after === undefined ? (
        <EmptyState
          icon={<NavigationIcon name="circle-check" />}
          title={i18n.t(`${INBOX}.emptyTitle`)}
          description={i18n.t(`${INBOX}.emptyDescription`)}
        />
      ) : (
        <ApprovalsTable rows={page?.items ?? []} isLoading={approvals.isPending} />
      )}
      {cursors.length === 1 && page?.after === undefined ? null : (
        <Pager cursors={cursors} next={page?.after} setCursors={setCursors} />
      )}
    </>
  );
}

/** The status filter of the inbox. */
function StatusControl(props: {
  readonly status: ApprovalStatusFilter;
  readonly onChange: (status: ApprovalStatusFilter) => void;
}) {
  const i18n = useI18n();
  return (
    <SegmentedControl
      aria-label={i18n.t(`${INBOX}.filterStatus`)}
      value={props.status}
      onValueChange={(value) => props.onChange(value as ApprovalStatusFilter)}
    >
      {Object.keys(approvalStatusFilters).map((filter) => (
        <SegmentedControlItem key={filter} value={filter}>
          {i18n.t(`${INBOX}.filter.${filter}`)}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

/** The inbox could not be read; "Try again". */
function LoadFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.t(`${INBOX}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.t(`${INBOX}.retry`)}
        </Button>
      }
    >
      {i18n.t(`${INBOX}.loadFailedDescription`)}
    </Alert>
  );
}

/** "Previous page" and "Next page". */
function Pager(props: {
  readonly cursors: Cursors;
  readonly next: string | undefined;
  readonly setCursors: Dispatch<SetStateAction<Cursors>>;
}) {
  const i18n = useI18n();
  return (
    <nav aria-label={i18n.t(`${INBOX}.pages`)}>
      <Button
        variant="secondary"
        disabled={props.cursors.length === 1}
        onClick={() => props.setCursors((current) => current.slice(0, -1))}
      >
        {i18n.t(`${INBOX}.previousPage`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={props.next === undefined}
        onClick={() => props.setCursors((current) => [...current, props.next])}
      >
        {i18n.t(`${INBOX}.nextPage`)}
      </Button>
    </nav>
  );
}
