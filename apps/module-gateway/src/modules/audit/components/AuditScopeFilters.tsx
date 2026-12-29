import { Combobox, type IComboboxOption, Field } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useServerTools } from "../hooks/useServerTools.ts";
import type { IAuditScopeFiltersProps } from "../interfaces/IAuditScopeFiltersProps.ts";
import { auditFilterOptionsOf } from "../services/auditFilterOptionsOf.ts";
import { auditSearchWith } from "../services/auditSearchWith.ts";
import type { ReactElement } from "react";

/** Texts of `pages.audit.filters`. */
const FILTERS = "pages.audit.filters";

/**
 * The filters by virtual server, server and tool; a tool only once a server is chosen.
 * @param props The explorer's state and the names of the servers to filter by.
 * @returns The three filters.
 */
export function AuditScopeFilters({ search, setSearch, names }: IAuditScopeFiltersProps): ReactElement {
  const i18n = useI18n();
  const serverTools = useServerTools(search.server);
  return (
    <>
      <Field label={i18n.fixed(`${FILTERS}.virtualServer`)}>
        <Choice
          options={auditFilterOptionsOf(names.virtualServers, search.virtualServer)}
          value={search.virtualServer ?? null}
          onValueChange={(value) => setSearch(auditSearchWith(search, { key: "virtualServer", value }))}
        />
      </Field>
      <Field label={i18n.fixed(`${FILTERS}.server`)}>
        <Choice
          options={auditFilterOptionsOf(names.servers, search.server)}
          value={search.server ?? null}
          // Another server's tool would match nothing.
          onValueChange={(value) =>
            setSearch(auditSearchWith(search, { key: "server", value, cleared: ["tool"] }))
          }
        />
      </Field>
      <Field
        label={i18n.fixed(`${FILTERS}.tool`)}
        description={search.server === undefined ? i18n.fixed(`${FILTERS}.toolDescription`) : undefined}
      >
        <Choice
          options={auditFilterOptionsOf(
            serverTools.map((tool) => ({ id: tool.id, name: tool.exposedName })),
            search.tool,
          )}
          value={search.tool ?? null}
          onValueChange={(value) => setSearch(auditSearchWith(search, { key: "tool", value }))}
          isDisabled={search.server === undefined && search.tool === undefined}
        />
      </Field>
    </>
  );
}

/** A clearable combobox with the filters' texts. */
function Choice(props: {
  readonly options: readonly IComboboxOption[];
  readonly value: string | null;
  readonly onValueChange: (value: string | null) => void;
  readonly isDisabled?: boolean;
}) {
  const i18n = useI18n();
  return (
    <Combobox
      options={props.options}
      value={props.value}
      onValueChange={props.onValueChange}
      placeholder={i18n.t(`${FILTERS}.any`)}
      searchPlaceholder={i18n.t(`${FILTERS}.search`)}
      emptyText={i18n.t(`${FILTERS}.noMatches`)}
      {...(props.isDisabled === undefined ? {} : { disabled: props.isDisabled })}
      isClearable
    />
  );
}
