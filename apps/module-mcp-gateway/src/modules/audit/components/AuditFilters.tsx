import { Button, SegmentedControl, SegmentedControlItem } from "@fundusstack/ui";
import { auditDecisionFilters } from "../../../constants/auditDecisionFilters.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { AuditDecisionFilter } from "../../../interfaces/AuditDecisionFilter.ts";
import { isFiltered } from "../../../services/isFiltered.ts";
import type { IAuditFiltersProps } from "../interfaces/IAuditFiltersProps.ts";
import { auditSearchWith } from "../services/auditSearchWith.ts";
import { auditSearchWithout } from "../services/auditSearchWithout.ts";
import { AuditCallerFilter } from "./AuditCallerFilter.tsx";
import { AuditRangeFilter } from "./AuditRangeFilter.tsx";
import { AuditScopeFilters } from "./AuditScopeFilters.tsx";

/** Texts of `pages.audit.filters`. */
const FILTERS = "pages.audit.filters";

/**
 * The filters of the explorer: time range, decision, virtual server,
 * server, tool and caller (a pseudonym or a service account). There is no
 * filter by MCP client: the audit API keeps the client out, since a client
 * with a single user names that user.
 * @param props The explorer's state and the names of the servers to filter by.
 * @returns The filters.
 */
export function AuditFilters({ search, setSearch, names }: IAuditFiltersProps) {
  const i18n = useI18n();
  return (
    <>
      <AuditRangeFilter search={search} setSearch={setSearch} />
      <SegmentedControl
        aria-label={i18n.t(`${FILTERS}.decision`)}
        value={search.decision}
        onValueChange={(value) => setSearch({ ...search, decision: value as AuditDecisionFilter })}
      >
        {auditDecisionFilters.map((decision) => (
          <SegmentedControlItem key={decision} value={decision}>
            {i18n.t(`${FILTERS}.decisions.${decision}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <AuditScopeFilters search={search} setSearch={setSearch} names={names} />
      <AuditCallerFilter
        principal={search.principal}
        onChange={(value) => setSearch(auditSearchWith(search, "principal", value))}
      />
      {isFiltered(search) ? (
        <Button
          variant="secondary"
          onClick={() =>
            setSearch({
              ...auditSearchWithout(search, "virtualServer", "server", "tool", "principal"),
              decision: "all",
            })
          }
        >
          {i18n.t(`${FILTERS}.clear`)}
        </Button>
      ) : null}
    </>
  );
}
