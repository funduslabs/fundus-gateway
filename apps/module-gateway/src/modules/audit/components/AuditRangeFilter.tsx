import { Field, Input, SegmentedControl, SegmentedControlItem } from "@fundusstack/module-sdk/components";
import { auditRanges } from "../../../constants/auditRanges.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import { isKeyOf } from "../../../services/isKeyOf.ts";
import { localInputOf } from "../../../services/localInputOf.ts";
import { rangeProblemOf } from "../../../services/rangeProblemOf.ts";
import { timeOfLocalInput } from "../../../services/timeOfLocalInput.ts";
import type { IAuditRangeFilterProps } from "../interfaces/IAuditRangeFilterProps.ts";
import { auditSearchWith } from "../services/auditSearchWith.ts";
import { auditSearchWithout } from "../services/auditSearchWithout.ts";
import type { ReactElement } from "react";

/** Texts of `pages.audit.filters`. */
const FILTERS = "pages.audit.filters";

/**
 * The time range of the explorer: a preset ending now, or a custom range with its start and end.
 * @param props The explorer's state whose time range is filtered.
 * @returns The range control and, for a custom range, its fields.
 */
export function AuditRangeFilter({ search, setSearch }: IAuditRangeFilterProps): ReactElement {
  const i18n = useI18n();
  return (
    <>
      <SegmentedControl
        className="self-start"
        aria-label={i18n.t(`${FILTERS}.range`)}
        value={search.range}
        onValueChange={(value) => {
          if (value === "custom") setSearch({ ...search, range: value });
          else if (isKeyOf(auditRanges, value))
            setSearch({ ...auditSearchWithout(search, "from", "to"), range: value });
        }}
      >
        {[...Object.keys(auditRanges), "custom"].map((range) => (
          <SegmentedControlItem key={range} value={range}>
            {i18n.fixed(`${FILTERS}.ranges.${range}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {search.range === "custom" ? <CustomRange search={search} setSearch={setSearch} /> : null}
    </>
  );
}

/** The start and end of a custom range, with what is wrong with them. */
function CustomRange(props: {
  readonly search: IAuditSearch;
  readonly setSearch: (search: IAuditSearch) => void;
}) {
  const { search, setSearch } = props;
  const i18n = useI18n();
  const problem = rangeProblemOf(search);
  const set = (key: "from" | "to", value: string) =>
    setSearch(auditSearchWith(search, { key, value: timeOfLocalInput(value) ?? null }));
  return (
    <>
      <Field
        label={i18n.fixed(`${FILTERS}.from`)}
        required
        error={problem === "fromMissing" ? i18n.fixed("pages.audit.range.fromMissing") : undefined}
      >
        <Input
          type="datetime-local"
          value={localInputOf(search.from)}
          onChange={(event) => set("from", event.target.value)}
        />
      </Field>
      <Field
        label={i18n.fixed(`${FILTERS}.to`)}
        description={i18n.fixed(`${FILTERS}.toDescription`)}
        error={
          problem === "toBeforeFrom" || problem === "toInvalid"
            ? i18n.fixed(`pages.audit.range.${problem}`)
            : undefined
        }
      >
        <Input
          type="datetime-local"
          value={problem === "toInvalid" ? "" : localInputOf(search.to)}
          onChange={(event) => set("to", event.target.value)}
        />
      </Field>
    </>
  );
}
