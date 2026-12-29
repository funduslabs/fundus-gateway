import { Alert, Button, Text } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { rangeProblemOf } from "../../../services/rangeProblemOf.ts";
import { useAuditNames } from "../hooks/useAuditNames.ts";
import type { IAuditExplorerProps } from "../interfaces/IAuditExplorerProps.ts";
import { AuditFilters } from "./AuditFilters.tsx";
import { AuditList } from "./AuditList.tsx";
import { AuditRecordPanel } from "./AuditRecordPanel.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.audit`. */
const AUDIT = "pages.audit";

/**
 * The explorer of the audit log: its filters, where a preset range ends,
 * the list of the filtered range and the details of the open record.
 * @param props The explorer's state in the URL, the filter it makes and where a preset range ends.
 * @returns The explorer.
 */
export function AuditExplorer({
  search,
  setSearch,
  filter,
  now,
  onRefresh,
}: IAuditExplorerProps): ReactElement {
  const i18n = useI18n();
  const names = useAuditNames();
  const problem = rangeProblemOf(search);
  const { record, ...listed } = search;
  return (
    <>
      <AuditFilters search={search} setSearch={setSearch} names={names} />
      {search.range === "custom" ? null : <Until now={now} onRefresh={onRefresh} />}
      {filter === undefined ? (
        <Alert tone="info" title={i18n.fixed(`${AUDIT}.range.${problem ?? "fromMissing"}`)} />
      ) : (
        // A new filter starts at the first page again.
        <AuditList
          key={JSON.stringify(filter)}
          search={listed}
          filter={filter}
          names={names}
          onRefresh={search.range === "custom" ? undefined : onRefresh}
        />
      )}
      <AuditRecordPanel
        recordId={record}
        search={search}
        setSearch={setSearch}
        names={names}
        onClose={() => setSearch(listed)}
      />
    </>
  );
}

/** Where a preset range ends, and "Refresh" to move it to now. */
function Until({ now, onRefresh }: { readonly now: number; readonly onRefresh: () => void }) {
  const i18n = useI18n();
  return (
    <Text tone="muted">
      {i18n.t(`${AUDIT}.until`, {
        time: i18n.formatDate(new Date(now).toISOString(), { dateStyle: "medium", timeStyle: "medium" }),
      })}{" "}
      <Button variant="secondary" size="sm" onClick={onRefresh}>
        {i18n.fixed(`${AUDIT}.refresh`)}
      </Button>
    </Text>
  );
}
