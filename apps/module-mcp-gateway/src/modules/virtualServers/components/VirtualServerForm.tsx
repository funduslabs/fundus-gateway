import { isFundusError } from "../../../services/isFundusError.ts";
import type { VirtualServer } from "@fundusstack/mcp-gateway-sdk";
import {
  Alert,
  Badge,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  Field,
  Input,
  PageSection,
  Spinner,
  Text,
  Textarea,
} from "@fundusstack/ui";
import { Link } from "@tanstack/react-router";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { type UnavailableSelection, ToolPicker } from "./ToolPicker.tsx";
import { unavailabilityOf } from "../services/toolAvailability.ts";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useSelectableTools } from "../../../hooks/useSelectableTools.ts";
import { collidingNames, slugFromName, virtualServerRules } from "../services/virtualServerRules.ts";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** What the form saves. */
export interface VirtualServerFormValues {
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  /** The selected tools, in the order they were picked. */
  readonly toolIds: readonly string[];
}

export interface VirtualServerFormProps {
  /** The virtual server to change; without it the form creates one. */
  readonly initial?: VirtualServer;
  /** Whether the save runs. */
  readonly pending: boolean;
  /** The error of the last save, if it failed. */
  readonly error: unknown;
  /** Saves the values, which the form has checked. */
  readonly onSubmit: (values: VirtualServerFormValues) => void;
  /** Where "Cancel" leads. */
  readonly cancelPath: string;
}

/** A selected tool as the names preview shows it. */
interface NamedSelection {
  readonly toolId: string;
  readonly exposedName: string;
  readonly serverName: string;
}

/** A tool picked in the form, with what the form shows of it. */
interface PickedTool extends NamedSelection {
  readonly name: string;
}

/** Texts of `pages.virtualServers.form`. */
const FORM = "pages.virtualServers.form";

/** The key of the message for a failed save, and whether it concerns the slug. */
function saveErrorOf(error: unknown): { readonly key: string; readonly slug: boolean } {
  const code = isFundusError(error) ? error.code : undefined;
  if (code === "virtual_server_slug_taken") return { key: `${FORM}.slugTaken`, slug: true };
  if (code === "exposed_name_taken") return { key: `${FORM}.errorExposedNameTaken`, slug: false };
  if (code === "tool_not_selectable") return { key: `${FORM}.errorToolNotSelectable`, slug: false };
  if (isFundusError(error) && error.status === 412) return { key: `${FORM}.errorChanged`, slug: false };
  return { key: `${FORM}.errorUnknown`, slug: false };
}

/**
 * Creates or changes a virtual server: name, URL name (slug, only when
 * creating: it is immutable), description and the tools of approved
 * servers. Before saving it shows the names clients will see and refuses
 * names that collide, as the service would.
 */
export function VirtualServerForm({ initial, pending, error, onSubmit, cancelPath }: VirtualServerFormProps) {
  const i18n = useI18n();
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(initial !== undefined);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [toolIds, setToolIds] = useState<readonly string[]>(initial?.tools.map((tool) => tool.toolId) ?? []);
  const [submitted, setSubmitted] = useState(false);
  // Tools picked in this form, as they were when picked: a refetch may drop them from the picker.
  const [picked, setPicked] = useState<ReadonlyMap<string, PickedTool>>(new Map());
  const form = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState(0);

  const selectableTools = new Map(
    selectable.servers.flatMap(({ server, tools }) =>
      tools.map((tool): [string, PickedTool] => [
        tool.id,
        { toolId: tool.id, name: tool.name, exposedName: tool.exposedName, serverName: server.name },
      ]),
    ),
  );
  const loaded = !servers.isPending && !selectable.isPending && !servers.isError && !selectable.isError;
  // Picked here, but no longer selectable: the service would refuse them (`tool_not_selectable`).
  const gone = loaded
    ? toolIds.flatMap((toolId) => {
        const tool = picked.get(toolId);
        return tool === undefined || selectableTools.has(toolId) ? [] : [tool];
      })
    : [];
  const unavailable: UnavailableSelection[] = (initial?.tools ?? [])
    .flatMap((tool) =>
      selectableTools.has(tool.toolId)
        ? []
        : [
            {
              toolId: tool.toolId,
              name: tool.name,
              exposedName: tool.exposedName,
              reason:
                unavailabilityOf(tool, servers.data ?? [], i18n) ??
                i18n.t("pages.virtualServers.status.toolRemoved"),
            },
          ],
    )
    .concat(
      gone.map((tool) => ({
        toolId: tool.toolId,
        name: tool.name,
        exposedName: tool.exposedName,
        reason: i18n.t(`${FORM}.pickGone`),
      })),
    );
  const named = toolIds.flatMap((toolId): NamedSelection[] => {
    const tool = selectableTools.get(toolId) ?? picked.get(toolId);
    if (tool !== undefined) return [tool];
    const kept = initial?.tools.find((entry) => entry.toolId === toolId);
    if (kept === undefined) return [];
    const server = servers.data?.find((candidate) => candidate.id === kept.serverId);
    return [{ toolId, exposedName: kept.exposedName, serverName: server?.name ?? "" }];
  });
  const colliding = collidingNames(named);

  const trimmedName = name.trim();
  const errors = {
    name:
      trimmedName === ""
        ? i18n.t(`${FORM}.nameRequired`)
        : trimmedName.length > virtualServerRules.maxNameLength
          ? i18n.t(`${FORM}.tooLong`, { max: virtualServerRules.maxNameLength })
          : undefined,
    slug:
      initial === undefined && !virtualServerRules.slugPattern.test(slug)
        ? i18n.t(`${FORM}.slugInvalid`)
        : undefined,
    description:
      description.length > virtualServerRules.maxDescriptionLength
        ? i18n.t(`${FORM}.tooLong`, { max: virtualServerRules.maxDescriptionLength })
        : undefined,
    tools:
      toolIds.length > virtualServerRules.maxTools
        ? i18n.t(`${FORM}.tooManyTools`, { max: virtualServerRules.maxTools })
        : gone.length > 0
          ? i18n.t(`${FORM}.removeGone`)
          : undefined,
  };
  const valid = Object.values(errors).every((message) => message === undefined) && colliding.size === 0;
  const saveError = error === null || error === undefined ? undefined : saveErrorOf(error);

  const changeName = (value: string) => {
    setName(value);
    if (!slugEdited) setSlug(slugFromName(value));
  };
  const toggle = (toolId: string, selected: boolean) => {
    const tool = selectableTools.get(toolId);
    if (selected && tool !== undefined) setPicked((current) => new Map(current).set(toolId, tool));
    setToolIds((current) =>
      selected
        ? current.includes(toolId)
          ? current
          : [...current, toolId]
        : current.filter((id) => id !== toolId),
    );
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setAttempt((count) => count + 1);
    if (!valid || pending) return;
    onSubmit({ name: trimmedName, slug, description, toolIds });
  };
  const shown = (message: string | undefined) => (submitted ? message : undefined);

  const columns = nameColumns(i18n, colliding);

  // After a refused save, focus goes to the first problem: an invalid field, else an error message.
  useEffect(() => {
    if (attempt === 0 && error == null) return;
    const problem = form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-form-error]');
    problem?.focus();
  }, [attempt, error]);

  return (
    <form ref={form} noValidate onSubmit={submit} aria-busy={pending}>
      {saveError === undefined || saveError.slug ? null : (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${FORM}.saveFailedTitle`)}
          tabIndex={-1}
          data-form-error
        >
          {i18n.t(saveError.key)}
        </Alert>
      )}
      <PageSection title={i18n.t(`${FORM}.detailsTitle`)} layout="split">
        <Field
          label={i18n.t(`${FORM}.name`)}
          description={i18n.t(`${FORM}.nameDescription`)}
          error={shown(errors.name)}
          required
        >
          <Input
            value={name}
            onChange={(event) => changeName(event.target.value)}
            maxLength={virtualServerRules.maxNameLength}
            autoComplete="off"
          />
        </Field>
        {initial === undefined ? (
          <Field
            label={i18n.t(`${FORM}.slug`)}
            description={i18n.t(`${FORM}.slugDescription`)}
            error={saveError?.slug ? i18n.t(saveError.key) : shown(errors.slug)}
            required
          >
            <Input
              value={slug}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(event.target.value);
              }}
              maxLength={63}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
        ) : (
          <Field label={i18n.t(`${FORM}.slug`)} description={i18n.t(`${FORM}.slugFixed`)}>
            <Input value={slug} readOnly spellCheck={false} />
          </Field>
        )}
        <Field label={i18n.t(`${FORM}.description`)} error={shown(errors.description)}>
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={virtualServerRules.maxDescriptionLength}
            rows={3}
          />
        </Field>
      </PageSection>
      <PageSection
        title={i18n.t(`${FORM}.toolsTitle`)}
        description={i18n.t(`${FORM}.toolsDescription`)}
        actions={
          <output>
            <Text as="span" tone="muted">
              {i18n.t(`${FORM}.selectedCount`, { count: toolIds.length })}
            </Text>
          </output>
        }
      >
        {shown(errors.tools) === undefined ? null : (
          <Alert tone="danger" role="alert" tabIndex={-1} data-form-error>
            {errors.tools}
          </Alert>
        )}
        {servers.isError || selectable.isError ? (
          <Alert tone="danger" role="alert" title={i18n.t(`${FORM}.toolsLoadFailedTitle`)}>
            {i18n.t(`${FORM}.toolsLoadFailedDescription`)}
          </Alert>
        ) : servers.isPending || selectable.isPending ? (
          <Spinner label={i18n.t(`${FORM}.toolsLoading`)} />
        ) : (
          <ToolPicker
            servers={selectable.servers}
            unavailable={unavailable}
            selected={new Set(toolIds)}
            onToggle={toggle}
          />
        )}
      </PageSection>
      <PageSection title={i18n.t(`${FORM}.namesTitle`)} description={i18n.t(`${FORM}.namesDescription`)}>
        {colliding.size === 0 ? null : (
          <Alert
            tone="danger"
            role="alert"
            title={i18n.t(`${FORM}.collisionsTitle`)}
            tabIndex={-1}
            data-form-error
          >
            {i18n.t(`${FORM}.collisionsDescription`)}
          </Alert>
        )}
        <DataTable
          columns={columns}
          rows={named}
          getRowId={(row) => row.toolId}
          caption={i18n.t(`${FORM}.namesCaption`)}
          emptyState={<Text tone="muted">{i18n.t(`${FORM}.namesEmpty`)}</Text>}
        />
      </PageSection>
      <div>
        <Button type="submit" variant="primary" isLoading={pending}>
          {i18n.t(initial === undefined ? `${FORM}.create` : `${FORM}.save`)}
        </Button>{" "}
        <Button asChild variant="secondary">
          <Link to={cancelPath}>{i18n.t(`${FORM}.cancel`)}</Link>
        </Button>
      </div>
    </form>
  );
}

/** The columns of the names preview: the name clients see, its server, and whether it collides. */
function nameColumns(i18n: ConsoleI18n, colliding: ReadonlySet<string>): IDataTableColumn<NamedSelection>[] {
  return [
    {
      id: "exposedName",
      header: i18n.t(`${FORM}.columnExposedName`),
      cell: (row) => <Code>{row.exposedName}</Code>,
    },
    { id: "server", header: i18n.t(`${FORM}.columnServer`), cell: (row) => row.serverName },
    {
      id: "collision",
      header: i18n.t(`${FORM}.columnCheck`),
      cell: (row) =>
        colliding.has(row.exposedName) ? (
          <Badge tone="danger">{i18n.t(`${FORM}.collision`)}</Badge>
        ) : (
          <Badge tone="success">{i18n.t(`${FORM}.unique`)}</Badge>
        ),
    },
  ];
}
