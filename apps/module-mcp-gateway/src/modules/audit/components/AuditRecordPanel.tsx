import { isFundusError } from "../../../services/isFundusError.ts";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { AuditRecord } from "@fundusstack/mcp-gateway-sdk";
import { useAuditRecord } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Badge,
  Button,
  Code,
  DescriptionList,
  PageSection,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Spinner,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { useState } from "react";
import type { ConsoleArea } from "../../../interfaces/ConsoleArea.ts";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { decisionTone } from "../constants/decisionTone.ts";
import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";
import { Caller } from "./Caller.tsx";
import { RequestReidentificationForm } from "./RequestReidentificationForm.tsx";
import type { AuditNames } from "../hooks/useAuditNames.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.audit.detail`. */
const DETAIL = "pages.audit.detail";

/** The tone of the explanation per decision. */
const explanationTone = { allowed: "success", observed: "warning", denied: "danger" } as const;

export interface AuditRecordPanelProps {
  /** The record whose details are open; none closes the panel. */
  readonly recordId: string | undefined;
  readonly search: AuditSearch;
  readonly setSearch: (search: AuditSearch) => void;
  readonly names: AuditNames;
  readonly onClose: () => void;
}

/**
 * The details of one call beside the list: "why was this blocked?" (the
 * rule that applied and the next step, with links for who may take it),
 * what was called by whom and how it ended, and for who may re-identify
 * the request to learn who is behind the pseudonym.
 */
export function AuditRecordPanel({ recordId, search, setSearch, names, onClose }: AuditRecordPanelProps) {
  const i18n = useI18n();
  // The record last shown, whose link in the list gets the focus back when the panel closes.
  const [shown, setShown] = useState(recordId);
  if (recordId !== undefined && recordId !== shown) setShown(recordId);
  return (
    <Sheet open={recordId !== undefined} onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent
        closeLabel={i18n.t(`${DETAIL}.close`)}
        onCloseAutoFocus={(event) => {
          // The panel opens from a link of the list, not from a trigger Radix knows.
          event.preventDefault();
          focusAfterPanel(shown);
        }}
      >
        {recordId === undefined ? null : (
          <RecordDetail recordId={recordId} search={search} setSearch={setSearch} names={names} />
        )}
      </SheetContent>
    </Sheet>
  );
}

/**
 * Gives the focus back to the list's link of the record, or, when the list
 * does not show it (a link from elsewhere, another page), to the heading.
 */
function focusAfterPanel(recordId: string | undefined): void {
  const link =
    recordId === undefined ? null : document.querySelector<HTMLElement>(`a[data-record="${recordId}"]`);
  if (link !== null) {
    link.focus();
    return;
  }
  const heading = document.querySelector("h1");
  if (heading === null) return;
  heading.setAttribute("tabindex", "-1");
  heading.focus();
}

function RecordDetail({
  recordId,
  search,
  setSearch,
  names,
}: Omit<AuditRecordPanelProps, "onClose"> & { readonly recordId: string }) {
  const i18n = useI18n();
  const record = useAuditRecord(recordId);
  if (record.data === undefined)
    return (
      <>
        <SheetHeader>
          <SheetTitle>{i18n.t(`${DETAIL}.title`)}</SheetTitle>
          <SheetDescription>{i18n.t(`${DETAIL}.loading`)}</SheetDescription>
        </SheetHeader>
        <SheetBody>
          {record.isError ? (
            <Alert tone="danger" role="alert" title={i18n.t(`${DETAIL}.loadFailedTitle`)}>
              {i18n.t(
                isFundusError(record.error) && record.error.status === 404
                  ? `${DETAIL}.notFound`
                  : "pages.audit.loadFailedDescription",
              )}
            </Alert>
          ) : (
            <Spinner label={i18n.t(`${DETAIL}.loading`)} />
          )}
        </SheetBody>
      </>
    );
  const data = record.data;
  const time = i18n.formatDate(data.startedAt, { dateStyle: "medium", timeStyle: "medium" });
  return (
    <>
      <SheetHeader>
        <SheetTitle>{i18n.t(`${DETAIL}.title_${data.decision}`)}</SheetTitle>
        <SheetDescription>
          {i18n.t(`${DETAIL}.description`, { item: data.exposedName ?? data.method, time })}
        </SheetDescription>
      </SheetHeader>
      <SheetBody>
        <Explanation record={data} />
        <CallDetails record={data} names={names} />
        <SimilarCalls record={data} search={search} setSearch={setSearch} />
        <CallerActions record={data} search={search} setSearch={setSearch} />
      </SheetBody>
    </>
  );
}

/** A link of a next step: where it goes, and who may open that page (any of the permissions). */
interface NextStepLink {
  readonly area: ConsoleArea;
  readonly segments: readonly string[];
  readonly key: string;
  readonly permissions: readonly string[];
}

/** Who may open a server's page, as the page itself decides. */
const serverPage = [permissions.manageServers, permissions.approveServers];

/** The links of a next step, for whoever may take it. */
function nextStepLinks(record: AuditRecord): NextStepLink[] {
  const rule = record.explanation.rule;
  const server = record.serverId;
  const links: NextStepLink[] = [];
  if ((rule === "permission_missing" || rule === "observe_mode") && server !== null)
    links.push({
      area: consoleAreas.access,
      segments: ["servers", server],
      key: "openAccess",
      // Granting is the next step; the access page shows grants only to who may grant.
      permissions: [permissions.manageServers],
    });
  if (rule === "awaiting_approval")
    links.push({
      area: consoleAreas.approvals,
      segments: [],
      key: "openApprovals",
      permissions: [permissions.approveServers],
    });
  if (rule === "stopped")
    links.push({
      area: consoleAreas.killSwitches,
      segments: [],
      key: "openKillSwitches",
      permissions: [permissions.useKillSwitch],
    });
  if ((rule === "stopped" || rule === "server_unchecked") && server !== null)
    links.push({
      area: consoleAreas.servers,
      segments: [server],
      key: "openServer",
      permissions: serverPage,
    });
  return links;
}

/** "Why was this blocked?": the rule that applied, in words, and what to do about it. */
function Explanation({ record }: { readonly record: AuditRecord }) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const rule = record.explanation.rule;
  const links = nextStepLinks(record).filter((link) =>
    link.permissions.some((permission) => granted.has(permission)),
  );
  return (
    <>
      <Alert tone={explanationTone[record.decision]} title={i18n.t(`pages.audit.rule.${rule}.title`)}>
        {i18n.t(`pages.audit.rule.${rule}.summary`)}
      </Alert>
      {record.explanation.nextStep === null ? null : (
        <PageSection title={i18n.t(`${DETAIL}.nextStep`)}>
          <Text>{i18n.t(`pages.audit.rule.${rule}.nextStep`)}</Text>
          {links.length === 0 ? null : (
            <div>
              {links.map(({ area, segments, key }, index) => (
                <span key={key}>
                  {index === 0 ? null : " "}
                  <Button asChild variant="secondary">
                    <RouterLink to={path(area, ...segments)}>{i18n.t(`${DETAIL}.${key}`)}</RouterLink>
                  </Button>
                </span>
              ))}
            </div>
          )}
        </PageSection>
      )}
    </>
  );
}

/** What was called, through which virtual server, by whom, and how it ended. */
function CallDetails({ record, names }: { readonly record: AuditRecord; readonly names: AuditNames }) {
  const i18n = useI18n();
  const optional = (key: string, term: string, value: string | number | null) =>
    value === null ? [] : [{ key, term: i18n.t(`${DETAIL}.${term}`), details: <Code>{String(value)}</Code> }];
  return (
    <PageSection title={i18n.t(`${DETAIL}.callTitle`)}>
      <DescriptionList
        items={[
          {
            key: "startedAt",
            term: i18n.t(`${DETAIL}.startedAt`),
            details: (
              <time dateTime={record.startedAt}>
                {i18n.formatDate(record.startedAt, { dateStyle: "long", timeStyle: "medium" })}
              </time>
            ),
          },
          { key: "caller", term: i18n.t(`${DETAIL}.caller`), details: <Caller record={record} /> },
          {
            key: "item",
            term: i18n.t(`${DETAIL}.item_${record.itemType}`),
            details: <Code>{record.exposedName ?? record.upstreamName ?? record.method}</Code>,
          },
          { key: "method", term: i18n.t(`${DETAIL}.method`), details: <Code>{record.method}</Code> },
          {
            key: "virtualServer",
            term: i18n.t(`${DETAIL}.virtualServer`),
            details: names.virtualServer(record.virtualServerId) ?? <Code>{record.virtualServerId}</Code>,
          },
          ...(record.serverId === null
            ? []
            : [
                {
                  key: "server",
                  term: i18n.t(`${DETAIL}.server`),
                  details: names.server(record.serverId) ?? <Code>{record.serverId}</Code>,
                },
              ]),
          {
            key: "decision",
            term: i18n.t(`${DETAIL}.decision`),
            details: (
              <Badge tone={decisionTone[record.decision]}>
                {i18n.t(`pages.audit.decision.${record.decision}`)}
              </Badge>
            ),
          },
          ...optional("permission", "permission", record.permission),
          {
            key: "outcome",
            term: i18n.t(`${DETAIL}.outcome`),
            details:
              record.outcome === null
                ? i18n.t("pages.audit.running")
                : i18n.t(`pages.audit.outcome.${record.outcome}`),
          },
          ...(record.credentialKind === null
            ? []
            : [
                {
                  key: "credential",
                  term: i18n.t(`${DETAIL}.credential`),
                  details: i18n.t(`${DETAIL}.credentialKind.${record.credentialKind}`),
                },
              ]),
          ...(record.durationMs === null
            ? []
            : [
                {
                  key: "duration",
                  term: i18n.t(`${DETAIL}.duration`),
                  details: i18n.t(`${DETAIL}.milliseconds`, { count: record.durationMs }),
                },
              ]),
          ...optional("errorCode", "errorCode", record.errorCode),
          { key: "id", term: i18n.t(`${DETAIL}.id`), details: <Code>{record.id}</Code> },
        ]}
      />
    </PageSection>
  );
}

/**
 * Narrows the list to calls like this one: through its virtual server, to
 * its server or of its tool. This is also how someone who reads only the
 * audit log, and so cannot list servers to pick from, filters by them.
 */
function SimilarCalls({
  record,
  search,
  setSearch,
}: {
  readonly record: AuditRecord;
  readonly search: AuditSearch;
  readonly setSearch: (search: AuditSearch) => void;
}) {
  const i18n = useI18n();
  const { record: _open, tool: _tool, ...listed } = search;
  const filters: { key: "virtualServer" | "server" | "tool"; value: string; next: AuditSearch }[] = [
    {
      key: "virtualServer",
      value: record.virtualServerId,
      next: {
        ...(search.tool === undefined ? listed : { ...listed, tool: search.tool }),
        virtualServer: record.virtualServerId,
      },
    },
    // Another server's tool would match nothing, so a server drops the tool.
    ...(record.serverId === null
      ? []
      : [{ key: "server" as const, value: record.serverId, next: { ...listed, server: record.serverId } }]),
    ...(record.toolId === null || record.serverId === null
      ? []
      : [
          {
            key: "tool" as const,
            value: record.toolId,
            next: { ...listed, server: record.serverId, tool: record.toolId },
          },
        ]),
  ];
  return (
    <PageSection title={i18n.t(`${DETAIL}.similarTitle`)}>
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
    </PageSection>
  );
}

/**
 * The caller's other calls, and for a person, the request to learn who is
 * behind the pseudonym (`mcp-gateway.reidentify_audit`, four eyes).
 */
function CallerActions({
  record,
  search,
  setSearch,
}: {
  readonly record: AuditRecord;
  readonly search: AuditSearch;
  readonly setSearch: (search: AuditSearch) => void;
}) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const [requesting, setRequesting] = useState(false);
  const { record: _open, ...listed } = search;
  const mayRequest = record.principalType === "user" && granted.has(permissions.reidentifyAudit);
  return (
    <PageSection title={i18n.t(`${DETAIL}.callerTitle`)} description={i18n.t(`${DETAIL}.callerDescription`)}>
      <div>
        <Button
          variant="secondary"
          disabled={search.principal === record.principal}
          onClick={() => setSearch({ ...listed, principal: record.principal })}
        >
          {i18n.t(`${DETAIL}.filterCaller`)}
        </Button>{" "}
        {mayRequest && !requesting ? (
          <Button variant="secondary" onClick={() => setRequesting(true)}>
            {i18n.t(`${DETAIL}.requestReidentification`)}
          </Button>
        ) : null}
      </div>
      {mayRequest && requesting ? (
        <RequestReidentificationForm
          pseudonym={record.principal}
          auditRecordIds={[record.id]}
          onCancel={() => setRequesting(false)}
        />
      ) : null}
    </PageSection>
  );
}
