import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { useReidentifications } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  EmptyState,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
} from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { MaskedTexts } from "../../../providers/MaskedTexts.tsx";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { hasSeveralPages } from "../../../services/hasSeveralPages.ts";
import { isFirstPageEmpty } from "../../../services/isFirstPageEmpty.ts";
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
 * `/gateway/audit/reidentifications`: the four-eyes requests to learn
 * who is behind a pseudonym, for people with `gateway.read_audit` and
 * `gateway.reidentify_audit`. The second person decides here what
 * others asked; requesters reveal what was approved.
 * @returns The page.
 */
export function ReidentificationsPage(): ReactElement {
  const i18n = useI18n();
  return (
    <MaskedTexts>
      <ConsolePage
        area={consoleAreas.audit}
        textKey="reidentifications"
        allPermissions={[PERMISSIONS.reidentifyAudit]}
        breadcrumb={<AuditBreadcrumb current={i18n.t(`${INBOX}.title`)} />}
      >
        <ReidentificationList />
      </ConsolePage>
    </MaskedTexts>
  );
}

/** The requests, newest first, open ones by default. */
function ReidentificationList() {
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
      <ReidentificationResults
        requests={requests}
        isEmpty={isFirstPageEmpty(page, after) && status === "open"}
      />
      {hasSeveralPages(cursors, page?.after) ? (
        <Pager cursors={cursors} next={page?.after} setCursors={setCursors} />
      ) : null}
    </>
  );
}

/** The table of the current page, that no request is open, or why the inbox cannot be read. */
function ReidentificationResults({
  requests,
  isEmpty,
}: {
  readonly requests: ReturnType<typeof useReidentifications>;
  readonly isEmpty: boolean;
}) {
  const i18n = useI18n();
  if (requests.isError) return <LoadFailed retry={() => void requests.refetch()} />;
  if (isEmpty)
    return (
      <EmptyState
        icon={<NavigationIcon name="circle-check" />}
        title={i18n.t(`${INBOX}.emptyTitle`)}
        description={i18n.t(`${INBOX}.emptyDescription`)}
      />
    );
  return <ReidentificationsTable rows={requests.data?.items ?? []} isLoading={requests.isPending} />;
}

/** The status filter of the inbox. */
function StatusControl(props: {
  readonly status: IReidentificationStatusFilter;
  readonly onChange: (status: IReidentificationStatusFilter) => void;
}) {
  const i18n = useI18n();
  return (
    <SegmentedControl
      className="self-start"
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
