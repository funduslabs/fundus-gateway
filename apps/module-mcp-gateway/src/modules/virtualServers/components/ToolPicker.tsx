import { Checkbox, Code, EmptyState, Field, Fieldset, Input, NavigationIcon, Text } from "@fundusstack/ui";
import { useDeferredValue, useState } from "react";
import type { ServerTools } from "../../../hooks/useServerDirectory.ts";
import { useI18n } from "../../../providers/i18n.tsx";

/** A tool the virtual server selects although it can no longer be selected anew. */
export interface UnavailableSelection {
  readonly toolId: string;
  readonly name: string;
  readonly exposedName: string;
  /** Why clients do not see it, already translated. */
  readonly reason: string;
}

export interface ToolPickerProps {
  /** The approved servers with their tools. */
  readonly servers: readonly ServerTools[];
  /** Selected tools that are not among `servers`' tools. */
  readonly unavailable: readonly UnavailableSelection[];
  /** The ids of the selected tools. */
  readonly selected: ReadonlySet<string>;
  /** Selects or deselects a tool. */
  readonly onToggle: (toolId: string, selected: boolean) => void;
}

/** Whether `query` (lower case) occurs in any of `texts`, ignoring case. */
function matches(query: string, texts: readonly (string | null)[]): boolean {
  return query === "" || texts.some((text) => text?.toLowerCase().includes(query) === true);
}

/**
 * Picks tools of approved servers, grouped by server, with a search over
 * the names and descriptions of the tools and their servers. Each tool shows
 * the name clients will see. Selected tools that are no longer available
 * come last, so they can be removed.
 */
export function ToolPicker({ servers, unavailable, selected, onToggle }: ToolPickerProps) {
  const i18n = useI18n();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim().toLowerCase());
  const groups = servers.flatMap(({ server, tools }) => {
    const shown = matches(query, [server.name, server.prefix])
      ? tools
      : tools.filter((tool) => matches(query, [tool.name, tool.title, tool.description, tool.exposedName]));
    return shown.length === 0 ? [] : [{ server, tools: shown }];
  });
  // Always shown, whatever the search: they may have to be removed before saving.
  const shownUnavailable = unavailable;
  return (
    <>
      <Field label={i18n.t("pages.virtualServers.form.toolSearch")}>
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
      {servers.length === 0 ? (
        <EmptyState
          icon={<NavigationIcon name="server" />}
          title={i18n.t("pages.virtualServers.form.noSelectableToolsTitle")}
          description={i18n.t("pages.virtualServers.form.noSelectableToolsDescription")}
        />
      ) : null}
      <output>
        {servers.length > 0 && groups.length === 0 && shownUnavailable.length === 0 ? (
          <Text as="span" tone="muted">
            {i18n.t("pages.virtualServers.form.noToolMatches")}
          </Text>
        ) : null}
      </output>
      {groups.map(({ server, tools }) => (
        <Fieldset
          key={server.id}
          legend={server.name}
          // The legend of @fundusstack/ui 1.1.0 is not the fieldset's first child, so it does not name the group.
          aria-label={server.name}
          description={i18n.t("pages.virtualServers.form.serverGroup", {
            prefix: server.prefix,
            count: tools.length,
          })}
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
                  {tool.status === "approved"
                    ? null
                    : ` · ${i18n.t(`pages.virtualServers.form.toolStatus_${tool.status}`)}`}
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
      ))}
      {shownUnavailable.length === 0 ? null : (
        <Fieldset
          legend={i18n.t("pages.virtualServers.form.unavailableGroup")}
          aria-label={i18n.t("pages.virtualServers.form.unavailableGroup")}
          description={i18n.t("pages.virtualServers.form.unavailableGroupDescription")}
        >
          {shownUnavailable.map((tool) => (
            <Field
              key={tool.toolId}
              orientation="horizontal"
              controlPlacement="start"
              label={tool.name}
              description={
                <>
                  <Code>{tool.exposedName}</Code> · {tool.reason}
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
      )}
    </>
  );
}
