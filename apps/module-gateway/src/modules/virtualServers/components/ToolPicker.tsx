import {
  Checkbox,
  Code,
  EmptyState,
  Field,
  Fieldset,
  Input,
  NavigationIcon,
  Text,
} from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IServerTools } from "../../../interfaces/IServerTools.ts";
import { useToolSearch } from "../hooks/useToolSearch.ts";
import type { IToolPickerProps } from "../interfaces/IToolPickerProps.ts";
import type { ReactElement } from "react";

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/**
 * Picks tools of approved servers, grouped by server, with a search over
 * the names and descriptions of the tools and their servers. Each tool shows
 * the name clients will see. Selected tools that are no longer available
 * come last, so they can be removed.
 * @param props The tools to pick from, the selected ones and how to change the selection.
 * @returns The picker.
 */
export function ToolPicker({ servers, unavailable, selected, onToggle }: IToolPickerProps): ReactElement {
  const i18n = useI18n();
  const { search, setSearch, groups } = useToolSearch(servers);
  return (
    <>
      <Field label={i18n.fixed(`${FORM}.toolSearch`)}>
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          // Enter searches; it does not save the form around the picker.
          onKeyDown={(event) => {
            if (event.key === "Enter") event.preventDefault();
          }}
          leading={<NavigationIcon name="search" />}
        />
      </Field>
      <ToolPickerEmpty servers={servers} groups={groups} unavailableCount={unavailable.length} />
      {groups.map((group) => (
        <ToolPickerServer key={group.server.id} group={group} selected={selected} onToggle={onToggle} />
      ))}
      <ToolPickerUnavailable unavailable={unavailable} selected={selected} onToggle={onToggle} />
    </>
  );
}

/** That no approved server offers tools, or that no tool matches the search. */
function ToolPickerEmpty(props: {
  readonly servers: readonly IServerTools[];
  readonly groups: readonly IServerTools[];
  readonly unavailableCount: number;
}) {
  const i18n = useI18n();
  const { servers, groups, unavailableCount } = props;
  return (
    <>
      {servers.length === 0 ? (
        <EmptyState
          icon={<NavigationIcon name="server" />}
          title={i18n.fixed(`${FORM}.noSelectableToolsTitle`)}
          description={i18n.fixed(`${FORM}.noSelectableToolsDescription`)}
        />
      ) : null}
      <output>
        {/* Unavailable tools are always shown, whatever the search: they may have to be removed before saving. */}
        {servers.length > 0 && groups.length === 0 && unavailableCount === 0 ? (
          <Text as="span" tone="muted">
            {i18n.fixed(`${FORM}.noToolMatches`)}
          </Text>
        ) : null}
      </output>
    </>
  );
}

/** The tools of one server that match the search. */
function ToolPickerServer({
  group: { server, tools },
  selected,
  onToggle,
}: Pick<IToolPickerProps, "selected" | "onToggle"> & { readonly group: IServerTools }) {
  const i18n = useI18n();
  return (
    <Fieldset
      legend={server.name}
      // The legend of @fundusstack/module-sdk/components 1.1.0 is not the fieldset's first child, so it does not name the group.
      aria-label={server.name}
      description={i18n.t(`${FORM}.serverGroup`, { prefix: server.prefix, count: tools.length })}
    >
      {tools.map((tool) => (
        <Field
          key={tool.id}
          orientation="horizontal"
          controlPlacement="start"
          label={tool.title ?? tool.name}
          description={
            <>
              <Code>{tool.exposedName}</Code>
              {tool.status === "approved" ? null : ` · ${i18n.t(`${FORM}.toolStatus_${tool.status}`)}`}
              {tool.description ? ` · ${tool.description}` : null}
            </>
          }
        >
          <Checkbox
            checked={selected.has(tool.id)}
            onCheckedChange={(checked) => onToggle(tool.id, checked === true)}
          />
        </Field>
      ))}
    </Fieldset>
  );
}

/** The selected tools that are no longer available, so they can be removed. */
function ToolPickerUnavailable({
  unavailable,
  selected,
  onToggle,
}: Pick<IToolPickerProps, "unavailable" | "selected" | "onToggle">) {
  const i18n = useI18n();
  if (unavailable.length === 0) return null;
  return (
    <Fieldset
      legend={i18n.t(`${FORM}.unavailableGroup`)}
      aria-label={i18n.t(`${FORM}.unavailableGroup`)}
      description={i18n.fixed(`${FORM}.unavailableGroupDescription`)}
    >
      {unavailable.map((tool) => (
        <Field
          key={tool.toolId}
          orientation="horizontal"
          controlPlacement="start"
          label={tool.name}
          description={
            <>
              <Code>{tool.exposedName}</Code>
              {i18n.t(`${FORM}.unavailableReason`, { reason: tool.reason })}
            </>
          }
        >
          <Checkbox
            checked={selected.has(tool.toolId)}
            onCheckedChange={(checked) => onToggle(tool.toolId, checked === true)}
          />
        </Field>
      ))}
    </Fieldset>
  );
}
