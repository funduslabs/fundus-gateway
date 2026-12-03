import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { StoppedOverview } from "@funduslabs/mcp-gateway-sdk";
import { useStoppedOverview } from "@funduslabs/mcp-gateway-sdk/react";
import { type PlatformI18n, usePlatform } from "@funduslabs/module-sdk";
import { DataTable, type DataTableColumn, Link, StatusIndicator, Text } from "@funduslabs/ui";
import { Link as RouterLink } from "@tanstack/react-router";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { useConsolePath } from "../../console/useConsolePath.ts";
import { stopPermission } from "../access/accessData.ts";
import { StopAnythingButton } from "../killSwitches/KillSwitchDialogs.tsx";
import { NameOrId, OpenButton } from "./AuditLink.tsx";
import { OVERVIEW, QuestionCard } from "./QuestionCard.tsx";

/** Texts of `pages.overview.stopped`. */
const STOPPED = `${OVERVIEW}.stopped`;

type LatestKillSwitch = NonNullable<StoppedOverview["killSwitches"]>["latest"][number];

/**
 * "Is anything stopped?": the kill switches in effect and the blocked
 * servers (`GET /v1/overview/stopped`), each part only when the gateway
 * answers it for the viewer, and the stop itself for whoever may use the
 * kill switch. Reasons and stopped persons stay in the lists: free text
 * and a person's kill switch may name people (ADR 0031 §5).
 */
export function StoppedCard() {
  const { i18n, permissions: granted } = usePlatform();
  const path = useConsolePath();
  const stopped = useStoppedOverview();
  const killSwitches = stopped.data?.killSwitches ?? null;
  const blocked = stopped.data?.blockedServers ?? null;
  const mayStop = granted.has(stopPermission);
  // A server's page opens to who manages or approves servers.
  const linkServers = [permissions.manageServers, permissions.approveServers].some((permission) =>
    granted.has(permission),
  );
  return (
    <QuestionCard
      textKey="stopped"
      answer={stopped}
      actions={
        <>
          {killSwitches !== null && mayStop ? (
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
          <ul aria-label={i18n.t(`${STOPPED}.blockedList`)}>
            {blocked.latest.map((server) => (
              <li key={server.serverId}>
                {linkServers ? (
                  <Link asChild>
                    <RouterLink to={path(consoleAreas.servers, server.serverId)}>
                      {server.serverName}
                    </RouterLink>
                  </Link>
                ) : (
                  server.serverName
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </QuestionCard>
  );
}

function killSwitchColumns(i18n: PlatformI18n): DataTableColumn<LatestKillSwitch>[] {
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
