import { useApprovals } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
} from "@fundusstack/module-sdk/components";
import { type Dispatch, type ReactElement, type SetStateAction, useState } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { hasSeveralPages } from "../../../services/hasSeveralPages.ts";
import { isFirstPageEmpty } from "../../../services/isFirstPageEmpty.ts";
import { APPROVAL_STATUS_FILTERS } from "../constants/APPROVAL_STATUS_FILTERS.ts";
import type { IApprovalStatusFilter } from "../interfaces/IApprovalStatusFilter.ts";
import { isApprovalStatusFilter } from "../services/isApprovalStatusFilter.ts";
import { ApprovalsTable } from "./ApprovalsTable.tsx";

/** Texts of `pages.approvals`. */
const INBOX = "pages.approvals";

/**
 * `/gateway/approvals`: the approval requests of servers and tool definitions, pending ones first.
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
      <ApprovalResults
        approvals={approvals}
        isEmpty={isFirstPageEmpty(page, after) && status === "pending"}
      />
      {hasSeveralPages(cursors, page?.after) ? (
        <Pager cursors={cursors} next={page?.after} setCursors={setCursors} />
      ) : null}
    </>
  );
}

/** The table of the current page, that nothing waits for a decision, or why the inbox cannot be read. */
function ApprovalResults({
  approvals,
  isEmpty,
}: {
  readonly approvals: ReturnType<typeof useApprovals>;
  readonly isEmpty: boolean;
}) {
  const i18n = useI18n();
  if (approvals.isError) return <LoadFailed onRetry={() => void approvals.refetch()} />;
  if (isEmpty)
    return (
      <EmptyState
        icon={<NavigationIcon name="circle-check" />}
        title={i18n.fixed(`${INBOX}.emptyTitle`)}
        description={i18n.fixed(`${INBOX}.emptyDescription`)}
      />
    );
  return <ApprovalsTable rows={approvals.data?.items ?? []} isLoading={approvals.isPending} />;
}

/** The status filter of the inbox. */
function StatusControl(props: {
  readonly status: IApprovalStatusFilter;
  readonly onChange: (status: IApprovalStatusFilter) => void;
}) {
  const i18n = useI18n();
  return (
    <SegmentedControl
      className="self-start"
      aria-label={i18n.t(`${INBOX}.filterStatus`)}
      value={props.status}
      onValueChange={(value) => {
        if (isApprovalStatusFilter(value)) props.onChange(value);
      }}
    >
      {Object.keys(APPROVAL_STATUS_FILTERS).map((filter) => (
        <SegmentedControlItem key={filter} value={filter}>
          {i18n.fixed(`${INBOX}.filter.${filter}`)}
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
      title={i18n.fixed(`${INBOX}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed(`${INBOX}.retry`)}
        </Button>
      }
    >
      {i18n.fixed(`${INBOX}.loadFailedDescription`)}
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
        {i18n.fixed(`${INBOX}.previousPage`)}
      </Button>{" "}
      <Button
        variant="secondary"
        disabled={props.next === undefined}
        onClick={() => props.setCursors((current) => [...current, props.next])}
      >
        {i18n.fixed(`${INBOX}.nextPage`)}
      </Button>
    </nav>
  );
}
