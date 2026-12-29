import type { IKillSwitch } from "@fundusstack/gateway-sdk";
import { useKillSwitches } from "@fundusstack/gateway-sdk/react";
import {
  Alert,
  Button,
  DataTable,
  type IDataTableColumn,
  EmptyState,
  NavigationIcon,
  StatusIndicator,
  Text,
} from "@fundusstack/module-sdk/components";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { PrincipalName } from "../../../components/PrincipalName.tsx";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import { ReleaseButton } from "../../../components/ReleaseButton.tsx";
import { StopAnythingButton } from "../../../components/StopAnythingButton.tsx";
import { KillSwitchTarget } from "./KillSwitchTarget.tsx";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ReactElement } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.killSwitches`. */
const KILL = "pages.killSwitches";

/** How many released kill switches the history shows. */
const HISTORY_SIZE = 20;

/**
 * `/gateway/kill-switches`: the global stop. Stops a server, a tool or
 * a person at once with a reason, shows what is stopped now and lets
 * people holding `gateway.use_kill_switch` lift it, and keeps the
 * latest released ones with who lifted them and why.
 * @returns The page.
 */
export function KillSwitchesPage(): ReactElement {
  return (
    <ConsolePage area={consoleAreas.killSwitches} textKey="killSwitches" actions={<StopAnythingButton />}>
      <InEffect />
      <History />
    </ConsolePage>
  );
}

/** Says that the kill switches could not be read, with a button that reads them again. */
function LoadFailed({ onRetry }: { readonly onRetry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="danger"
      role="alert"
      title={i18n.fixed(`${KILL}.loadFailedTitle`)}
      actions={
        <Button variant="secondary" onClick={onRetry}>
          {i18n.fixed(`${KILL}.retry`)}
        </Button>
      }
    >
      {i18n.fixed(`${KILL}.loadFailedDescription`)}
    </Alert>
  );
}

/** What is stopped now, or that nothing is. */
function InEffect() {
  const i18n = useI18n();
  const inEffect = useKillSwitchesInEffect();
  if (inEffect.isError) return <LoadFailed onRetry={() => void inEffect.refetch()} />;
  if (inEffect.data?.length === 0) {
    return (
      <EmptyState
        icon={<NavigationIcon name="zap" />}
        title={i18n.fixed(`${KILL}.emptyTitle`)}
        description={i18n.fixed(`${KILL}.emptyDescription`)}
      />
    );
  }
  return (
    <ConsoleSection
      title={i18n.fixed(`${KILL}.inEffectTitle`)}
      description={i18n.t(`${KILL}.inEffectDescription`, { count: inEffect.data?.length ?? 0 })}
    >
      <DataTable
        columns={inEffectColumns(i18n)}
        rows={[...(inEffect.data ?? [])]}
        getRowId={(row) => row.id}
        caption={i18n.t(`${KILL}.inEffectTitle`)}
        isLoading={inEffect.isPending}
      />
    </ConsoleSection>
  );
}

/** The latest lifted kill switches, with who lifted them and why. */
function History() {
  const i18n = useI18n();
  const released = useKillSwitches({ filter: { status: ["released"] }, pageSize: HISTORY_SIZE });
  if (released.isError || released.data?.items.length === 0) return null;
  return (
    <ConsoleSection
      title={i18n.fixed(`${KILL}.historyTitle`)}
      description={i18n.fixed(`${KILL}.historyDescription`)}
    >
      <DataTable
        columns={historyColumns(i18n)}
        rows={[...(released.data?.items ?? [])]}
        getRowId={(row) => row.id}
        caption={i18n.t(`${KILL}.historyTitle`)}
        isLoading={released.isPending}
        emptyState={<Text tone="muted">{i18n.fixed(`${KILL}.noHistory`)}</Text>}
      />
    </ConsoleSection>
  );
}

/** Who stopped or released, and when. */
function ByAt({ by, at }: { readonly by: IKillSwitch["triggeredBy"] | null; readonly at: string | null }) {
  const i18n = useI18n();
  return (
    <>
      {by === null ? null : <PrincipalName principal={by} />}
      {at === null ? null : (
        <>
          {" · "}
          <time dateTime={at}>{i18n.formatRelativeTime(at)}</time>
        </>
      )}
    </>
  );
}

/** The columns of what is stopped now: target, reason, stopped, status, actions. */
function inEffectColumns(i18n: IConsoleI18n): IDataTableColumn<IKillSwitch>[] {
  return [
    {
      id: "target",
      header: i18n.fixed(`${KILL}.columnTarget`),
      cell: (row) => <KillSwitchTarget killSwitch={row} />,
    },
    {
      id: "reason",
      header: i18n.fixed(`${KILL}.columnReason`),
      cell: (row) => <ProseCell>{row.reason}</ProseCell>,
    },
    {
      id: "triggered",
      header: i18n.fixed(`${KILL}.columnTriggered`),
      cell: (row) => <ByAt by={row.triggeredBy} at={row.triggeredAt} />,
    },
    {
      id: "status",
      header: i18n.fixed(`${KILL}.columnStatus`),
      cell: (row) => (
        <StatusIndicator tone={row.status === "active" ? "danger" : "warning"}>
          {i18n.fixed(`${KILL}.status.${row.status}`)}
        </StatusIndicator>
      ),
    },
    {
      id: "actions",
      header: i18n.fixed(`${KILL}.columnActions`),
      cell: (row) => <ReleaseButton killSwitch={row} name={<KillSwitchTarget killSwitch={row} />} />,
    },
  ];
}

/** The columns of the history: target, reason, stopped, why lifted, lifted. */
function historyColumns(i18n: IConsoleI18n): IDataTableColumn<IKillSwitch>[] {
  return [
    {
      id: "target",
      header: i18n.fixed(`${KILL}.columnTarget`),
      cell: (row) => <KillSwitchTarget killSwitch={row} />,
    },
    {
      id: "reason",
      header: i18n.fixed(`${KILL}.columnReason`),
      cell: (row) => <ProseCell>{row.reason}</ProseCell>,
    },
    {
      id: "triggered",
      header: i18n.fixed(`${KILL}.columnTriggered`),
      cell: (row) => <ByAt by={row.triggeredBy} at={row.triggeredAt} />,
    },
    {
      id: "releaseReason",
      header: i18n.fixed(`${KILL}.columnReleaseReason`),
      cell: (row) => <ProseCell>{row.releaseReason}</ProseCell>,
    },
    {
      id: "released",
      header: i18n.fixed(`${KILL}.columnReleased`),
      cell: (row) => <ByAt by={row.releasedBy} at={row.releasedAt} />,
    },
  ];
}
