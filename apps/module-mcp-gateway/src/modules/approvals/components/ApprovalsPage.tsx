import { useApprovals } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
} from "@fundusstack/ui";
import { type Dispatch, type ReactElement, type SetStateAction, useState } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { APPROVAL_STATUS_FILTERS } from "../constants/APPROVAL_STATUS_FILTERS.ts";
import type { IApprovalStatusFilter } from "../interfaces/IApprovalStatusFilter.ts";
import { isApprovalStatusFilter } from "../services/isApprovalStatusFilter.ts";
import { ApprovalsTable } from "./ApprovalsTable.tsx";

/** Texts of `pages.approvals`. */
const INBOX = "pages.approvals";

/**
 * `/mcp-gateway/approvals`: the approval requests of servers and tool definitions, pending ones first.
 * @returns The page.
 */
export function ApprovalsPage(): ReactElement {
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
  const [status, setStatus] = useState<IApprovalStatusFilter>("pending");
  // The cursors of the pages read so far; `undefined` for the first page.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const statuses = APPROVAL_STATUS_FILTERS[status];
  const approvals = useApprovals({
    sort: "-createdAt",
    ...(statuses === undefined ? {} : { filter: { status: statuses } }),
    ...(after === undefined ? {} : { after }),
  });
  const page = approvals.data;
  const filter = (value: IApprovalStatusFilter) => {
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
  readonly status: IApprovalStatusFilter;
  readonly onChange: (status: IApprovalStatusFilter) => void;
}) {
  const i18n = useI18n();
  return (
    <SegmentedControl
      aria-label={i18n.t(`${INBOX}.filterStatus`)}
      value={props.status}
      onValueChange={(value) => {
        if (isApprovalStatusFilter(value)) props.onChange(value);
      }}
    >
      {Object.keys(APPROVAL_STATUS_FILTERS).map((filter) => (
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
  readonly cursors: readonly (string | undefined)[];
  readonly next: string | undefined;
  readonly setCursors: Dispatch<SetStateAction<readonly (string | undefined)[]>>;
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
