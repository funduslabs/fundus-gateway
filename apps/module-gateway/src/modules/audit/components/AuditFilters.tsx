import { Button, SegmentedControl, SegmentedControlItem } from "@fundusstack/module-sdk/components";
import { AUDIT_DECISION_FILTERS } from "../../../constants/AUDIT_DECISION_FILTERS.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { isFiltered } from "../../../services/isFiltered.ts";
import type { IAuditFiltersProps } from "../interfaces/IAuditFiltersProps.ts";
import { auditSearchWith } from "../services/auditSearchWith.ts";
import { auditSearchWithout } from "../services/auditSearchWithout.ts";
import { AuditCallerFilter } from "./AuditCallerFilter.tsx";
import { AuditClientFilter } from "./AuditClientFilter.tsx";
import { AuditRangeFilter } from "./AuditRangeFilter.tsx";
import { AuditScopeFilters } from "./AuditScopeFilters.tsx";
import type { ReactElement } from "react";

/** Texts of `pages.audit.filters`. */
const FILTERS = "pages.audit.filters";

/**
 * The filters of the explorer: time range, decision, virtual server,
 * server, tool, caller (a pseudonym or a service account) and MCP client,
 * by the label the log names it by (`Client 2`): a client's id or name can
 * name its single user, so the audit API keeps both out.
 * @param props The explorer's state and the names of the servers to filter by.
 * @returns The filters.
 */
export function AuditFilters({ search, setSearch, names }: IAuditFiltersProps): ReactElement {
  const i18n = useI18n();
  return (
    <>
      <AuditRangeFilter search={search} setSearch={setSearch} />
      <SegmentedControl
        className="self-start"
        aria-label={i18n.t(`${FILTERS}.decision`)}
        value={search.decision}
        onValueChange={(value) => {
          const decision = AUDIT_DECISION_FILTERS.find((filter) => filter === value);
          if (decision !== undefined) setSearch({ ...search, decision });
        }}
      >
        {AUDIT_DECISION_FILTERS.map((decision) => (
          <SegmentedControlItem key={decision} value={decision}>
            {i18n.fixed(`${FILTERS}.decisions.${decision}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className="grid gap-4 sm:grid-cols-3">
        <AuditScopeFilters search={search} setSearch={setSearch} names={names} />
        <AuditCallerFilter
          principal={search.principal}
          onChange={(value) => setSearch(auditSearchWith(search, { key: "principal", value }))}
        />
        <AuditClientFilter
          client={search.client}
          onChange={(value) => setSearch(auditSearchWith(search, { key: "client", value }))}
        />
      </div>
      <ClearFilters search={search} setSearch={setSearch} />
    </>
  );
}

/** "Clear filters", while the explorer filters anything besides the range. */
function ClearFilters({ search, setSearch }: Pick<IAuditFiltersProps, "search" | "setSearch">) {
  const i18n = useI18n();
  if (!isFiltered(search)) return null;
  return (
    <Button
      variant="secondary"
      className="self-start"
      onClick={() =>
        setSearch({
          ...auditSearchWithout(search, "virtualServer", "server", "tool", "principal", "client"),
          decision: "all",
        })
      }
    >
      {i18n.fixed(`${FILTERS}.clear`)}
    </Button>
  );
}
