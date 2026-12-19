import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { useAuditRecords } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, EmptyState, NavigationIcon } from "@fundusstack/ui";
import { type ReactElement, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useRefreshOnFocus } from "../../../hooks/useRefreshOnFocus.ts";
import { isFiltered } from "../../../services/isFiltered.ts";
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
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const [cursors, setCursors] = useState<ICursors>([undefined]);
  useRefreshOnFocus(() => {
    if (cursors.length === 1) onRefresh?.();
  });
  const after = cursors.at(-1);
  const records = useAuditRecords({ filter, pageSize: PAGE_SIZE, ...(after === undefined ? {} : { after }) });
  const page = records.data;
  // Asking who is behind a pseudonym from the list cites the calls of it shown on this page.
  const pseudonym = search.principal?.startsWith("psn_") === true ? search.principal : undefined;
  const cited = (page?.items ?? []).filter((item) => item.principal === pseudonym).map((item) => item.id);
  if (records.isError) return <LoadFailed retry={() => void records.refetch()} />;
  if (page !== undefined && page.items.length === 0 && after === undefined && !isFiltered(search))
    return (
      <EmptyState
        icon={<NavigationIcon name="scroll-text" />}
        title={i18n.t(`${AUDIT}.emptyTitle`)}
        description={i18n.t(`${AUDIT}.emptyDescription`)}
      />
    );
  return (
    <>
      {pseudonym !== undefined && cited.length > 0 && granted.has(PERMISSIONS.reidentifyAudit) ? (
        <RequestReidentificationDialog pseudonym={pseudonym} auditRecordIds={cited} />
      ) : null}
      <AuditTable rows={page?.items ?? []} isLoading={records.isPending} search={search} names={names} />
      {cursors.length === 1 && page?.after === undefined ? null : (
        <Pager cursors={cursors} next={page?.after} setCursors={setCursors} />
      )}
    </>
  );
}

/** The audit log could not be read; "Try again". */
function LoadFailed({ retry }: { readonly retry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.t(`${AUDIT}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={retry}>
          {i18n.t(`${AUDIT}.retry`)}
        </Button>
      }
    >
      {i18n.t(`${AUDIT}.loadFailedDescription`)}
    </Alert>
  );
}
