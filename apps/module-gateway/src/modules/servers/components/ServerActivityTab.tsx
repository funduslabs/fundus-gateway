import { useApprovals } from "@fundusstack/gateway-sdk/react";
import { Alert, Button, Link, Spinner, Text, Timeline } from "@fundusstack/module-sdk/components";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { PAGE_SIZE } from "../../../constants/PAGE_SIZE.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IServerActivityTabProps } from "../interfaces/IServerActivityTabProps.ts";
import { activityEntriesOf } from "../services/activityEntriesOf.tsx";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.servers.activity`. */
const ACTIVITY = "pages.servers.activity";

/**
 * What happened to the server and its tools' definitions, newest first:
 * each approval request (the registration, a new URL, a changed
 * definition) with who asked and why, its decisions and how it closed.
 * The audit log of calls is in Audit.
 * @param props The server the tab shows.
 * @returns The tab.
 */
export function ServerActivityTab({ server }: IServerActivityTabProps): ReactElement {
  const i18n = useI18n();
  const path = useConsolePath();
  const tools = useAllServerTools(server.id);
  const subjects = [server.id, ...(tools.data ?? []).map((tool) => tool.id)];
  const approvals = useApprovals({ filter: { subject: subjects }, sort: "-createdAt", pageSize: PAGE_SIZE });
  if (approvals.isError) return <ServerActivityTabFailed onRetry={() => void approvals.refetch()} />;
  if (approvals.data === undefined || tools.isPending)
    return <Spinner label={i18n.t(`${ACTIVITY}.loading`)} />;
  const items = approvals.data.items.flatMap((approval) => activityEntriesOf(i18n, server, approval));
  return (
    <ConsoleSection
      title={i18n.fixed(`${ACTIVITY}.title`)}
      description={i18n.fixed(`${ACTIVITY}.description`)}
    >
      {items.length === 0 ? (
        <Text tone="muted">{i18n.fixed(`${ACTIVITY}.none`)}</Text>
      ) : (
        <Timeline
          items={items.toSorted((left, right) => (right.dateTime ?? "").localeCompare(left.dateTime ?? ""))}
        />
      )}
      <Link asChild>
        <RouterLink to={path(consoleAreas.audit)}>{i18n.fixed(`${ACTIVITY}.auditLink`)}</RouterLink>
      </Link>
    </ConsoleSection>
  );
}

/** Says that the activity could not be read, with the way to read it again. */
function ServerActivityTabFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${ACTIVITY}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed("pages.servers.retry")}
        </Button>
      }
    >
      {i18n.fixed("pages.servers.loadFailedDescription")}
    </Alert>
  );
}
