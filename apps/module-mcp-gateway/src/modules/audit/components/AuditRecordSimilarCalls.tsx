import { Button } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditRecordSimilarCallsProps } from "../interfaces/IAuditRecordSimilarCallsProps.ts";
import { similarCallFiltersOf } from "../services/similarCallFiltersOf.ts";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.audit.detail`. */
const DETAIL = "pages.audit.detail";

/**
 * Narrows the list to calls like this one: through its virtual server, to
 * its server or of its tool. This is also how someone who reads only the
 * audit log, and so cannot list servers to pick from, filters by them.
 * @param props The record whose similar calls the list narrows to, and the explorer's state.
 * @returns The section.
 */
export function AuditRecordSimilarCalls({
  record,
  search,
  setSearch,
}: IAuditRecordSimilarCallsProps): ReactElement {
  const i18n = useI18n();
  const filters = similarCallFiltersOf(record, search);
  return (
    <ConsoleSection title={i18n.t(`${DETAIL}.similarTitle`)}>
      <div>
        {filters.map(({ key, value, next }, index) => (
          <span key={key}>
            {index === 0 ? null : " "}
            <Button
              variant="secondary"
              disabled={
                // Already the filter; for a server, only while no tool narrows it further.
                search[key] === value && (key !== "server" || search.tool === undefined)
              }
              onClick={() => setSearch(next)}
            >
              {i18n.t(`${DETAIL}.similar.${key}`)}
            </Button>
          </span>
        ))}
      </div>
    </ConsoleSection>
  );
}
