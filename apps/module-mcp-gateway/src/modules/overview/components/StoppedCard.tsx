import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IStoppedOverview } from "@fundusstack/mcp-gateway-sdk";
import { useStoppedOverview } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Link, StatusIndicator, Text } from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { StopAnythingButton } from "../../../components/StopAnythingButton.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import { NameOrId } from "./NameOrId.tsx";
import { OpenButton } from "./OpenButton.tsx";
import { QuestionCard } from "./QuestionCard.tsx";

/** Texts of `pages.overview.stopped`. */
const STOPPED = `${OVERVIEW}.stopped`;

/**
 * "Is anything stopped?": the kill switches in effect and the blocked
 * servers (`GET /v1/overview/stopped`), each part only when the gateway
 * answers it for the viewer, and the stop itself for whoever may use the
 * kill switch. Reasons and stopped persons stay in the lists: free text
 * and a person's kill switch may name people.
 * @returns The card.
 */
export function StoppedCard(): ReactElement {
  const { permissions: granted } = usePlatform();
  const stopped = useStoppedOverview();
  const canStop = granted.has(stopPermission);
  // A server's page opens to who manages or approves servers.
  const canLinkServers = [PERMISSIONS.manageServers, PERMISSIONS.approveServers].some((permission) =>
    granted.has(permission),
  );
  // Only what the current permissions cover, whatever a cached answer from before a role changed holds.
  const killSwitches = canStop ? (stopped.data?.killSwitches ?? null) : null;
  const blocked = canStop || canLinkServers ? (stopped.data?.blockedServers ?? null) : null;
  return (
    <QuestionCard
      textKey="stopped"
      answer={stopped}
      actions={<StoppedCardActions killSwitches={killSwitches} blocked={blocked} />}
    >
      <StoppedCardKillSwitches killSwitches={killSwitches} />
      <StoppedCardBlocked blocked={blocked} canLinkServers={canLinkServers} />
    </QuestionCard>
  );
}

/** The ways to the kill switches and the blocked servers, and the stop. */
function StoppedCardActions({
  killSwitches,
  blocked,
}: {
  readonly killSwitches: IStoppedOverview["killSwitches"];
  readonly blocked: IStoppedOverview["blockedServers"];
}) {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  return (
    <>
      {killSwitches !== null ? (
        <>
          <OpenButton to={path(consoleAreas.killSwitches)}>
            {i18n.t(`${STOPPED}.openKillSwitches`)}
          </OpenButton>{" "}
        </>
      ) : null}
      {blocked !== null && blocked.count > 0 && granted.has(PERMISSIONS.manageServers) ? (
        <>
          <OpenButton to={path(consoleAreas.servers)} search={{ status: "blocked" }}>
            {i18n.t(`${STOPPED}.openBlocked`)}
          </OpenButton>{" "}
        </>
      ) : null}
      <StopAnythingButton />
    </>
  );
}

/** The kill switches in effect, or nothing where the viewer may not read them. */
function StoppedCardKillSwitches({
  killSwitches,
}: {
  readonly killSwitches: IStoppedOverview["killSwitches"];
}) {
  const i18n = useI18n();
  if (killSwitches === null) return null;
  if (killSwitches.servers + killSwitches.tools + killSwitches.persons === 0)
    return <Text>{i18n.t(`${STOPPED}.killSwitchesNone`)}</Text>;
  return (
    <>
      <Text weight="medium">
        {i18n.t(`${STOPPED}.killSwitches`, {
          servers: i18n.t(`${OVERVIEW}.servers`, { count: killSwitches.servers }),
          tools: i18n.t(`${OVERVIEW}.tools`, { count: killSwitches.tools }),
          persons: i18n.t(`${OVERVIEW}.people`, { count: killSwitches.persons }),
        })}
      </Text>
      {killSwitches.latest.length === 0 ? null : (
        <DataTable
          columns={killSwitchColumns(i18n)}
          rows={[...killSwitches.latest]}
          getRowId={(row) => row.killSwitchId}
          caption={i18n.t(`${STOPPED}.caption`)}
        />
      )}
    </>
  );
}

/** The blocked servers, or nothing where the viewer may not read them. */
function StoppedCardBlocked({
  blocked,
  canLinkServers,
}: {
  readonly blocked: IStoppedOverview["blockedServers"];
  readonly canLinkServers: boolean;
}) {
  const i18n = useI18n();
  const path = useConsolePath();
  if (blocked === null) return null;
  if (blocked.count === 0) return <Text>{i18n.t(`${STOPPED}.blockedNone`)}</Text>;
  return (
    <>
      <Text weight="medium">{i18n.t(`${STOPPED}.blocked`, { count: blocked.count })}</Text>
      <DataTable
        columns={blockedColumns(
          i18n,
          canLinkServers ? (serverId) => path(consoleAreas.servers, serverId) : undefined,
        )}
        rows={[...blocked.latest]}
        getRowId={(row) => row.serverId}
        caption={i18n.t(`${STOPPED}.blockedList`)}
      />
    </>
  );
}

function killSwitchColumns(
  i18n: IConsoleI18n,
): IDataTableColumn<NonNullable<IStoppedOverview["killSwitches"]>["latest"][number]>[] {
  return [
    {
      id: "target",
      header: i18n.t(`${STOPPED}.columnTarget`),
      cell: (row) =>
        row.toolId === null ? (
          <NameOrId name={row.serverName} id={row.serverId} />
        ) : (
          <>
            <NameOrId name={row.toolName} id={row.toolId} />
            {i18n.t(`${STOPPED}.targetSeparator`)}
            <NameOrId name={row.serverName} id={row.serverId} />
          </>
        ),
    },
    {
      id: "status",
      header: i18n.t(`${STOPPED}.columnStatus`),
      cell: (row) => (
        <StatusIndicator tone={row.status === "active" ? "danger" : "warning"}>
          {i18n.t(`pages.killSwitches.status.${row.status}`)}
        </StatusIndicator>
      ),
    },
    {
      id: "since",
      header: i18n.t(`${STOPPED}.columnSince`),
      cell: (row) => <time dateTime={row.triggeredAt}>{i18n.formatRelativeTime(row.triggeredAt)}</time>,
    },
  ];
}

/** The blocked servers, each linking to its page when `pathOf` is given. */
function blockedColumns(
  i18n: IConsoleI18n,
  pathOf: ((serverId: string) => string) | undefined,
): IDataTableColumn<NonNullable<IStoppedOverview["blockedServers"]>["latest"][number]>[] {
  return [
    {
      id: "server",
      header: i18n.t(`${OVERVIEW}.columnServer`),
      cell: (row) =>
        pathOf === undefined ? (
          row.serverName
        ) : (
          <Link asChild>
            <RouterLink to={pathOf(row.serverId)}>{row.serverName}</RouterLink>
          </Link>
        ),
    },
  ];
}
