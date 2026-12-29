import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IAuditRecord } from "@fundusstack/gateway-sdk";
import { useAuditRecords } from "@fundusstack/gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, EmptyState, NavigationIcon } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus.ts";
import { hasSeveralPages } from "../../../services/hasSeveralPages.ts";
import { isFiltered } from "../../../services/isFiltered.ts";
import { isFirstPageEmpty } from "../../../services/isFirstPageEmpty.ts";
import type { ICursors } from "../interfaces/ICursors.ts";
import type { IAuditListProps } from "../interfaces/IAuditListProps.ts";
import { AuditTable } from "./AuditTable.tsx";
import { Pager } from "./Pager.tsx";
import { RequestReidentificationDialog } from "./RequestReidentificationDialog.tsx";

/** Texts of `pages.audit`. */
const AUDIT = "pages.audit";

/** Records per page. */
const PAGE_SIZE = 50;

/**
 * The calls of the filtered range, newest first, a page at a time. A call is
 * no event, so the first page of a preset range moves up to now when the
 * viewer comes back to it; a later page stays where the viewer left it.
 * @param props The filtered range of the audit log and the names of its servers.
 * @returns The list.
 */
export function AuditList({ search, filter, names, onRefresh }: IAuditListProps): ReactElement {
  const [cursors, setCursors] = useState<ICursors>([undefined]);
  useRefreshOnFocus(() => {
    if (cursors.length === 1) onRefresh?.();
  });
  const after = cursors.at(-1);
  const records = useAuditRecords({ filter, pageSize: PAGE_SIZE, ...(after === undefined ? {} : { after }) });
  const page = records.data;
  const rows = page?.items ?? [];
  if (records.isError) return <LoadFailed retry={() => void records.refetch()} />;
  if (isFirstPageEmpty(page, after) && !isFiltered(search)) return <AuditListEmpty />;
  return (
    <>
      <AuditListReidentification search={search} rows={rows} />
      <AuditTable rows={rows} isLoading={records.isPending} search={search} names={names} />
      {hasSeveralPages(cursors, page?.after) ? (
        <Pager cursors={cursors} next={page?.after} setCursors={setCursors} />
      ) : null}
    </>
  );
}

/** That the audit log holds no call yet. */
function AuditListEmpty() {
  const i18n = useI18n();
  return (
    <EmptyState
      icon={<NavigationIcon name="scroll-text" />}
      title={i18n.fixed(`${AUDIT}.emptyTitle`)}
      description={i18n.fixed(`${AUDIT}.emptyDescription`)}
    />
  );
}

/**
 * The request to learn who is behind the pseudonym the list is filtered by, for people who may ask:
 * it cites the calls of the pseudonym shown on this page.
 */
function AuditListReidentification({
  search,
  rows,
}: {
  readonly search: IAuditListProps["search"];
  readonly rows: readonly IAuditRecord[];
}) {
  const { permissions: granted } = usePlatform();
  const pseudonym = search.principal?.startsWith("psn_") === true ? search.principal : undefined;
  const cited = rows.filter((item) => item.principal === pseudonym).map((item) => item.id);
  if (pseudonym === undefined || cited.length === 0 || !granted.has(PERMISSIONS.reidentifyAudit)) return null;
  return <RequestReidentificationDialog pseudonym={pseudonym} auditRecordIds={cited} />;
}

/** The audit log could not be read; "Try again". */
function LoadFailed({ retry }: { readonly retry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${AUDIT}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={retry}>
          {i18n.fixed(`${AUDIT}.retry`)}
        </Button>
      }
    >
      {i18n.fixed(`${AUDIT}.loadFailedDescription`)}
    </Alert>
  );
}
