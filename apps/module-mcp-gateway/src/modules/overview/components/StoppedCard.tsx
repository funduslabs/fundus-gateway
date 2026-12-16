import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { StoppedOverview } from "@fundusstack/mcp-gateway-sdk";
import { useStoppedOverview } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { DataTable, type IDataTableColumn, Link, StatusIndicator, Text } from "@fundusstack/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { StopAnythingButton } from "../../../components/StopAnythingButton.tsx";
import { NameOrId, OpenButton } from "./AuditLink.tsx";
import { OVERVIEW, QuestionCard } from "./QuestionCard.tsx";
import type { ConsoleI18n } from "../../../interfaces/ConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";

/** Texts of `pages.overview.stopped`. */
const STOPPED = `${OVERVIEW}.stopped`;

type LatestKillSwitch = NonNullable<StoppedOverview["killSwitches"]>["latest"][number];

type BlockedServer = NonNullable<StoppedOverview["blockedServers"]>["latest"][number];

/**
 * "Is anything stopped?": the kill switches in effect and the blocked
 * servers (`GET /v1/overview/stopped`), each part only when the gateway
 * answers it for the viewer, and the stop itself for whoever may use the
 * kill switch. Reasons and stopped persons stay in the lists: free text
 * and a person's kill switch may name people.
 */
export function StoppedCard() {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const stopped = useStoppedOverview();
  const mayStop = granted.has(stopPermission);
  // A server's page opens to who manages or approves servers.
  const linkServers = [permissions.manageServers, permissions.approveServers].some((permission) =>
    granted.has(permission),
  );
  // Only what the current permissions cover, whatever a cached answer from before a role changed holds.
  const killSwitches = mayStop ? (stopped.data?.killSwitches ?? null) : null;
  const blocked = mayStop || linkServers ? (stopped.data?.blockedServers ?? null) : null;
  return (
    <QuestionCard
      textKey="stopped"
      answer={stopped}
      actions={
        <>
          {killSwitches !== null ? (
            <>
              <OpenButton to={path(consoleAreas.killSwitches)}>
                {i18n.t(`${STOPPED}.openKillSwitches`)}
              </OpenButton>{" "}
            </>
          ) : null}
          {blocked !== null && blocked.count > 0 && granted.has(permissions.manageServers) ? (
            <>
              <OpenButton to={path(consoleAreas.servers)} search={{ status: "blocked" }}>
                {i18n.t(`${STOPPED}.openBlocked`)}
              </OpenButton>{" "}
            </>
          ) : null}
          <StopAnythingButton />
        </>
      }
    >
      {killSwitches === null ? null : killSwitches.servers + killSwitches.tools + killSwitches.persons ===
        0 ? (
        <Text>{i18n.t(`${STOPPED}.killSwitchesNone`)}</Text>
      ) : (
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
      )}
      {blocked === null ? null : blocked.count === 0 ? (
        <Text>{i18n.t(`${STOPPED}.blockedNone`)}</Text>
      ) : (
        <>
          <Text weight="medium">{i18n.t(`${STOPPED}.blocked`, { count: blocked.count })}</Text>
          <DataTable
            columns={blockedColumns(
              i18n,
              linkServers ? (serverId) => path(consoleAreas.servers, serverId) : undefined,
            )}
            rows={[...blocked.latest]}
            getRowId={(row) => row.serverId}
            caption={i18n.t(`${STOPPED}.blockedList`)}
          />
        </>
      )}
    </QuestionCard>
  );
}

function killSwitchColumns(i18n: ConsoleI18n): IDataTableColumn<LatestKillSwitch>[] {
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
            {" · "}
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
  i18n: ConsoleI18n,
  pathOf: ((serverId: string) => string) | undefined,
): IDataTableColumn<BlockedServer>[] {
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
