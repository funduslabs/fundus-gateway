import {
  Button,
  Combobox,
  type IComboboxOption,
  Field,
  Input,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
} from "@fundusstack/ui";
import { useState } from "react";
import { auditDecisionFilters } from "../../../constants/auditDecisionFilters.ts";
import type { AuditDecisionFilter } from "../../../interfaces/AuditDecisionFilter.ts";
import type { AuditRange } from "../../../interfaces/AuditRange.ts";
import { auditRanges } from "../../../constants/auditRanges.ts";
import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";
import { isFiltered } from "../../../services/isFiltered.ts";
import { localInputOf } from "../../../services/localInputOf.ts";
import { PRINCIPAL } from "../../../constants/PRINCIPAL.ts";
import { rangeProblemOf } from "../../../services/rangeProblemOf.ts";
import { timeOfLocalInput } from "../../../services/timeOfLocalInput.ts";
import { type AuditNames, useServerTools } from "../hooks/useAuditNames.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.audit.filters`. */
const FILTERS = "pages.audit.filters";

export interface AuditFiltersProps {
  readonly search: AuditSearch;
  readonly setSearch: (search: AuditSearch) => void;
  readonly names: AuditNames;
}

/** The options of a filter, with the chosen id kept even when the session cannot read its name. */
function optionsOf(
  items: readonly { readonly id: string; readonly name: string }[],
  chosen: string | undefined,
): IComboboxOption[] {
  const options = items.map((item) => ({ value: item.id, label: item.name, keywords: [item.id] }));
  return chosen === undefined || options.some((option) => option.value === chosen)
    ? options
    : [...options, { value: chosen, label: chosen }];
}

/** Drops a key of the explorer's state. */
function without(search: AuditSearch, ...keys: (keyof AuditSearch)[]): AuditSearch {
  const next: Record<string, unknown> = { ...search };
  for (const key of keys) delete next[key];
  return next as unknown as AuditSearch;
}

/**
 * The filters of the explorer: time range, decision, virtual server,
 * server, tool and caller (a pseudonym or a service account). There is no
 * filter by MCP client: the audit API keeps the client out, since a client
 * with a single user names that user.
 */
export function AuditFilters({ search, setSearch, names }: AuditFiltersProps) {
  const i18n = useI18n();
  const serverTools = useServerTools(search.server);
  const set = (key: keyof AuditSearch, value: string | null, ...cleared: (keyof AuditSearch)[]) =>
    setSearch(
      value === null ? without(search, key, ...cleared) : { ...without(search, ...cleared), [key]: value },
    );
  const problem = rangeProblemOf(search);
  return (
    <>
      <SegmentedControl
        aria-label={i18n.t(`${FILTERS}.range`)}
        value={search.range}
        onValueChange={(value) => {
          const range = value as AuditRange;
          setSearch(range === "custom" ? { ...search, range } : { ...without(search, "from", "to"), range });
        }}
      >
        {[...Object.keys(auditRanges), "custom"].map((range) => (
          <SegmentedControlItem key={range} value={range}>
            {i18n.t(`${FILTERS}.ranges.${range}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {search.range === "custom" ? (
        <>
          <Field
            label={i18n.t(`${FILTERS}.from`)}
            required
            error={problem === "fromMissing" ? i18n.t("pages.audit.range.fromMissing") : undefined}
          >
            <Input
              type="datetime-local"
              value={localInputOf(search.from)}
              onChange={(event) => set("from", timeOfLocalInput(event.target.value) ?? null)}
            />
          </Field>
          <Field
            label={i18n.t(`${FILTERS}.to`)}
            description={i18n.t(`${FILTERS}.toDescription`)}
            error={
              problem === "toBeforeFrom" || problem === "toInvalid"
                ? i18n.t(`pages.audit.range.${problem}`)
                : undefined
            }
          >
            <Input
              type="datetime-local"
              value={problem === "toInvalid" ? "" : localInputOf(search.to)}
              onChange={(event) => set("to", timeOfLocalInput(event.target.value) ?? null)}
            />
          </Field>
        </>
      ) : null}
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
      <Field label={i18n.t(`${FILTERS}.virtualServer`)}>
        <Combobox
          options={optionsOf(names.virtualServers, search.virtualServer)}
          value={search.virtualServer ?? null}
          onValueChange={(value) => set("virtualServer", value)}
          placeholder={i18n.t(`${FILTERS}.any`)}
          searchPlaceholder={i18n.t(`${FILTERS}.search`)}
          emptyText={i18n.t(`${FILTERS}.noMatches`)}
          isClearable
        />
      </Field>
      <Field label={i18n.t(`${FILTERS}.server`)}>
        <Combobox
          options={optionsOf(names.servers, search.server)}
          value={search.server ?? null}
          // Another server's tool would match nothing.
          onValueChange={(value) => set("server", value, "tool")}
          placeholder={i18n.t(`${FILTERS}.any`)}
          searchPlaceholder={i18n.t(`${FILTERS}.search`)}
          emptyText={i18n.t(`${FILTERS}.noMatches`)}
          isClearable
        />
      </Field>
      <Field
        label={i18n.t(`${FILTERS}.tool`)}
        description={search.server === undefined ? i18n.t(`${FILTERS}.toolDescription`) : undefined}
      >
        <Combobox
          options={optionsOf(
            serverTools.map((tool) => ({ id: tool.id, name: tool.exposedName })),
            search.tool,
          )}
          value={search.tool ?? null}
          onValueChange={(value) => set("tool", value)}
          placeholder={i18n.t(`${FILTERS}.any`)}
          searchPlaceholder={i18n.t(`${FILTERS}.search`)}
          emptyText={i18n.t(`${FILTERS}.noMatches`)}
          disabled={search.server === undefined && search.tool === undefined}
          isClearable
        />
      </Field>
      <CallerFilter principal={search.principal} onChange={(value) => set("principal", value)} />
      {isFiltered(search) ? (
        <Button
          variant="secondary"
          onClick={() =>
            setSearch({ ...without(search, "virtualServer", "server", "tool", "principal"), decision: "all" })
          }
        >
          {i18n.t(`${FILTERS}.clear`)}
        </Button>
      ) : null}
    </>
  );
}

/** The caller filter: a pseudonym or a service account id, applied once it is one. */
function CallerFilter({
  principal,
  onChange,
}: {
  readonly principal: string | undefined;
  readonly onChange: (value: string | null) => void;
}) {
  const i18n = useI18n();
  const [text, setText] = useState(principal ?? "");
  // A caller set from elsewhere (a record's details, clearing the filters) replaces what was typed.
  const [shown, setShown] = useState(principal);
  if (principal !== shown) {
    setShown(principal);
    if ((principal ?? "") !== text.trim()) setText(principal ?? "");
  }
  const trimmed = text.trim();
  const invalid = trimmed !== "" && !PRINCIPAL.test(trimmed);
  return (
    <Field
      label={i18n.t(`${FILTERS}.caller`)}
      description={i18n.t(`${FILTERS}.callerDescription`)}
      error={invalid ? i18n.t(`${FILTERS}.callerInvalid`) : undefined}
    >
      <Input
        type="search"
        value={text}
        maxLength={68}
        spellCheck={false}
        leading={<NavigationIcon name="search" />}
        onChange={(event) => {
          setText(event.target.value);
          const value = event.target.value.trim();
          if (value === "") onChange(null);
          else if (PRINCIPAL.test(value)) onChange(value);
        }}
      />
    </Field>
  );
}
