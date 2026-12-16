import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { useReidentifications } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
} from "@fundusstack/ui";
import { useState } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { reidentificationStatusFilters } from "../constants/reidentificationStatusFilters.ts";
import type { Cursors } from "../interfaces/Cursors.ts";
import type { ReidentificationStatusFilter } from "../interfaces/ReidentificationStatusFilter.ts";
import { AuditBreadcrumb } from "./AuditBreadcrumb.tsx";
import { Pager } from "./Pager.tsx";
import { ReidentificationsTable } from "./ReidentificationsTable.tsx";

/** Texts of `pages.reidentifications`. */
const INBOX = "pages.reidentifications";

/**
 * `/mcp-gateway/audit/reidentifications`: the four-eyes requests to learn
 * who is behind a pseudonym, for people with `mcp-gateway.read_audit` and
 * `mcp-gateway.reidentify_audit`. The second person decides here what
 * others asked; requesters reveal what was approved.
 * @returns The page.
 */
export function ReidentificationsPage() {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.audit}
      textKey="reidentifications"
      allPermissions={[permissions.reidentifyAudit]}
      breadcrumb={<AuditBreadcrumb current={i18n.t(`${INBOX}.title`)} />}
    >
      <ReidentificationList />
    </ConsolePage>
  );
}

/** The requests, newest first, open ones by default. */
function ReidentificationList() {
  const i18n = useI18n();
  const [status, setStatus] = useState<ReidentificationStatusFilter>("open");
  const [cursors, setCursors] = useState<Cursors>([undefined]);
  const after = cursors.at(-1);
  const statuses = reidentificationStatusFilters[status];
  const requests = useReidentifications({
    ...(statuses === undefined ? {} : { filter: { status: statuses } }),
    ...(after === undefined ? {} : { after }),
  });
  const page = requests.data;
  const filter = (value: ReidentificationStatusFilter) => {
    setStatus(value);
    setCursors([undefined]);
  };
  return (
    <>
      <StatusControl status={status} onChange={filter} />
      {requests.isError ? (
        <LoadFailed retry={() => void requests.refetch()} />
      ) : page !== undefined && page.items.length === 0 && status === "open" && after === undefined ? (
        <EmptyState
          icon={<NavigationIcon name="circle-check" />}
          title={i18n.t(`${INBOX}.emptyTitle`)}
          description={i18n.t(`${INBOX}.emptyDescription`)}
        />
      ) : (
        <ReidentificationsTable rows={page?.items ?? []} isLoading={requests.isPending} />
      )}
      {cursors.length === 1 && page?.after === undefined ? null : (
        <Pager cursors={cursors} next={page?.after} setCursors={setCursors} />
      )}
    </>
  );
}

/** The status filter of the inbox. */
function StatusControl(props: {
  readonly status: ReidentificationStatusFilter;
  readonly onChange: (status: ReidentificationStatusFilter) => void;
}) {
  const i18n = useI18n();
  return (
    <SegmentedControl
      aria-label={i18n.t(`${INBOX}.filterStatus`)}
      value={props.status}
      onValueChange={(value) => props.onChange(value as ReidentificationStatusFilter)}
    >
      {Object.keys(reidentificationStatusFilters).map((filter) => (
        <SegmentedControlItem key={filter} value={filter}>
          {i18n.t(`${INBOX}.filter.${filter}`)}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

/** The inbox could not be read; "Try again". */
function LoadFailed({ retry }: { readonly retry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.t(`${INBOX}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={retry}>
          {i18n.t("pages.audit.retry")}
        </Button>
      }
    >
      {i18n.t("pages.audit.loadFailedDescription")}
    </Alert>
  );
}
