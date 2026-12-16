import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Reidentification } from "@fundusstack/mcp-gateway-sdk";
import { useReidentifications } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Badge,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  Link,
  NavigationIcon,
  SegmentedControl,
  SegmentedControlItem,
  Text,
} from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { AuditBreadcrumb } from "./AuditBreadcrumb.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.reidentifications`. */
const INBOX = "pages.reidentifications";

/** The status filters of the inbox, with the statuses each matches. */
const statusFilters = {
  open: ["requested", "approved"],
  done: ["rejected", "revealed", "closed"],
  all: undefined,
} as const satisfies Record<string, readonly Reidentification["status"][] | undefined>;

type StatusFilter = keyof typeof statusFilters;

/** The tone of a re-identification's status. */
export const reidentificationTone = {
  requested: "warning",
  approved: "info",
  rejected: "danger",
  revealed: "success",
  closed: "neutral",
} as const satisfies Record<Reidentification["status"], string>;

/**
 * `/mcp-gateway/audit/reidentifications`: the four-eyes requests to learn
 * who is behind a pseudonym, for people with `mcp-gateway.read_audit` and
 * `mcp-gateway.reidentify_audit`. The second person decides here what
 * others asked; requesters reveal what was approved.
 */
export function ReidentificationsPage() {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.audit}
      textKey="reidentifications"
      allPermissions={[permissions.reidentifyAudit]}
      breadcrumb={<AuditBreadcrumb current={i18n.t(`${INBOX}.title`)} />}
    >
      <ReidentificationList />
    </ConsolePage>
  );
}

/** The requests, newest first, open ones by default. */
function ReidentificationList() {
  const i18n = useI18n();
  const { principal } = usePlatform();
  const path = useConsolePath();
  const [status, setStatus] = useState<StatusFilter>("open");
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const statuses = statusFilters[status];
  const requests = useReidentifications({
    ...(statuses === undefined ? {} : { filter: { status: statuses } }),
    ...(after === undefined ? {} : { after }),
  });
  const page = requests.data;
  return (
    <>
      <SegmentedControl
        aria-label={i18n.t(`${INBOX}.filterStatus`)}
        value={status}
        onValueChange={(value) => {
          setStatus(value as StatusFilter);
          setCursors([undefined]);
        }}
      >
        {Object.keys(statusFilters).map((filter) => (
          <SegmentedControlItem key={filter} value={filter}>
            {i18n.t(`${INBOX}.filter.${filter}`)}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {requests.isError ? (
        <Alert
          tone="danger"
          role="alert"
          title={i18n.t(`${INBOX}.loadFailedTitle`)}
          actions={
            <Button variant="secondary" onClick={() => void requests.refetch()}>
              {i18n.t("pages.audit.retry")}
            </Button>
          }
        >
          {i18n.t("pages.audit.loadFailedDescription")}
        </Alert>
      ) : page !== undefined && page.items.length === 0 && status === "open" && after === undefined ? (
        <EmptyState
          icon={<NavigationIcon name="circle-check" />}
          title={i18n.t(`${INBOX}.emptyTitle`)}
          description={i18n.t(`${INBOX}.emptyDescription`)}
        />
      ) : (
        <DataTable
          columns={columns(i18n, path, principal.id)}
          rows={page?.items ?? []}
          getRowId={(row) => row.id}
          caption={i18n.t(`${INBOX}.caption`)}
          isLoading={requests.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${INBOX}.noResults`)}</Text>}
        />
      )}
      {cursors.length === 1 && page?.after === undefined ? null : (
        <nav aria-label={i18n.t("pages.audit.pages")}>
          <Button
            variant="secondary"
            disabled={cursors.length === 1}
            onClick={() => setCursors((current) => current.slice(0, -1))}
          >
            {i18n.t("pages.audit.previousPage")}
          </Button>{" "}
          <Button
            variant="secondary"
            disabled={page?.after === undefined}
            onClick={() => setCursors((current) => [...current, page?.after])}
          >
            {i18n.t("pages.audit.nextPage")}
          </Button>
        </nav>
      )}
    </>
  );
}

/** What the session is to do about a request: decide it, reveal it, or nothing. */
function nextActionOf(request: Reidentification, sessionId: string): "decide" | "reveal" | undefined {
  const mine = request.requester.id === sessionId;
  if (request.status === "requested" && !mine) return "decide";
  if (request.status === "approved" && mine) return "reveal";
  return undefined;
}

/** The columns: the pseudonym, who asked and why, when, the status and what the session is to do. */
function columns(
  i18n: ConsoleI18n,
  path: ReturnType<typeof useConsolePath>,
  sessionId: string,
): IDataTableColumn<Reidentification>[] {
  return [
    {
      id: "pseudonym",
      header: i18n.t(`${INBOX}.columnPseudonym`),
      cell: (row) => (
        <Link asChild>
          <RouterLink
            to={path(consoleAreas.audit, "reidentifications", row.id)}
            aria-label={i18n.t(`${INBOX}.open`, { pseudonym: row.pseudonym })}
          >
            <Code>{row.pseudonym}</Code>
          </RouterLink>
        </Link>
      ),
    },
    {
      id: "requester",
      header: i18n.t(`${INBOX}.columnRequester`),
      cell: (row) => <PrincipalName principal={row.requester} />,
    },
    { id: "reason", header: i18n.t(`${INBOX}.columnReason`), cell: (row) => row.reason },
    {
      id: "createdAt",
      header: i18n.t(`${INBOX}.columnCreated`),
      cell: (row) => <time dateTime={row.createdAt}>{i18n.formatRelativeTime(row.createdAt)}</time>,
    },
    {
      id: "status",
      header: i18n.t(`${INBOX}.columnStatus`),
      cell: (row) => {
        const action = nextActionOf(row, sessionId);
        return (
          <>
            <Badge tone={reidentificationTone[row.status]}>{i18n.t(`${INBOX}.status.${row.status}`)}</Badge>
            {action === undefined ? null : (
              <>
                {" "}
                <Text tone="muted">{i18n.t(`${INBOX}.action.${action}`)}</Text>
              </>
            )}
          </>
        );
      },
    },
  ];
}
