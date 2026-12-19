import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { useReidentifications } from "@fundusstack/mcp-gateway-sdk/react";
import {
  Alert,
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
} from "@fundusstack/ui";
import { type ReactElement, useState } from "react";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { isKeyOf } from "../../../services/isKeyOf.ts";
import { REIDENTIFICATION_STATUS_FILTERS } from "../constants/REIDENTIFICATION_STATUS_FILTERS.ts";
import type { ICursors } from "../interfaces/ICursors.ts";
import type { IReidentificationStatusFilter } from "../interfaces/IReidentificationStatusFilter.ts";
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
export function ReidentificationsPage(): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.audit}
      textKey="reidentifications"
      allPermissions={[PERMISSIONS.reidentifyAudit]}
      breadcrumb={<AuditBreadcrumb current={i18n.t(`${INBOX}.title`)} />}
    >
      <ReidentificationList />
    </ConsolePage>
  );
}

/** The requests, newest first, open ones by default. */
function ReidentificationList() {
  const i18n = useI18n();
  const [status, setStatus] = useState<IReidentificationStatusFilter>("open");
  const [cursors, setCursors] = useState<ICursors>([undefined]);
  const after = cursors.at(-1);
  const statuses = REIDENTIFICATION_STATUS_FILTERS[status];
  const requests = useReidentifications({
    ...(statuses === undefined ? {} : { filter: { status: statuses } }),
    ...(after === undefined ? {} : { after }),
  });
  const page = requests.data;
  const filter = (value: IReidentificationStatusFilter) => {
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
  readonly status: IReidentificationStatusFilter;
  readonly onChange: (status: IReidentificationStatusFilter) => void;
}) {
  const i18n = useI18n();
  return (
    <SegmentedControl
      aria-label={i18n.t(`${INBOX}.filterStatus`)}
      value={props.status}
      onValueChange={(value) => {
        if (isKeyOf(REIDENTIFICATION_STATUS_FILTERS, value)) props.onChange(value);
      }}
    >
      {Object.keys(REIDENTIFICATION_STATUS_FILTERS).map((filter) => (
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
