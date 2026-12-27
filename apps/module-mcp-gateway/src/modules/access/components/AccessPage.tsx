import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IKillSwitch, IServer } from "@fundusstack/mcp-gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import {
  Alert,
  Button,
  Code,
  DataTable,
  type IDataTableColumn,
  Link,
  StatusIndicator,
  Text,
} from "@fundusstack/module-sdk/components";
import { Link as RouterLink, useNavigate } from "@tanstack/react-router";
import { type FormEvent, type ReactElement, useState } from "react";
import { ProseCell } from "../../../components/ProseCell.tsx";
import { STACK_CLASS } from "../../../constants/STACK_CLASS.ts";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import type { ISubject } from "../../../interfaces/ISubject.ts";
import { SubjectPicker } from "../../../components/SubjectPicker.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { ServerStatus } from "../../../components/ServerStatus.tsx";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { stopPermission } from "../../../constants/stopPermission.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import { WouldBeDenialsSection } from "./WouldBeDenialsSection.tsx";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { AccessLoadFailed } from "./AccessLoadFailed.tsx";

/** Texts of `pages.access`. */
const ACCESS = "pages.access";

/** Who opens the area: whoever grants, switches observe mode, reads what it would block or stops. */
const accessPermissions = [
  PERMISSIONS.manageServers,
  PERMISSIONS.approveServers,
  PERMISSIONS.readAudit,
  stopPermission,
] as const;

/**
 * `/mcp-gateway/access`: who may call which tool and what stops them. The
 * servers with observe mode and kill switches, each leading to who has
 * access to it; "what may this person or team do?"; and what enforcement
 * would have blocked in the last seven days.
 * @returns The page.
 */
export function AccessPage(): ReactElement {
  return (
    <ConsolePage area={consoleAreas.access} anyPermission={accessPermissions} textKey="access">
      <KillSwitchesInEffect />
      <SubjectLookup />
      <ServersSection />
      <WouldBeDenialsSection />
    </ConsolePage>
  );
}

/** How many kill switches stop something now, linking to the global stop. */
function KillSwitchesInEffect() {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const inEffect = useKillSwitchesInEffect();
  if (!granted.has(stopPermission) || inEffect.data === undefined) return null;
  const count = inEffect.data.length;
  return (
    <Alert
      tone={count === 0 ? "info" : "danger"}
      title={i18n.t(`${ACCESS}.killSwitchesInEffect`, { count })}
      actions={
        <Button asChild variant="secondary">
          <RouterLink to={path(consoleAreas.killSwitches)}>{i18n.t(`${ACCESS}.openKillSwitches`)}</RouterLink>
        </Button>
      }
    >
      {i18n.t(`${ACCESS}.killSwitchesDescription`)}
    </Alert>
  );
}

/** Picks a person or team and opens what they may do. */
function SubjectLookup() {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const path = useConsolePath();
  const navigate = useNavigate();
  const [subject, setSubject] = useState<ISubject | undefined>(undefined);
  const [isSubmitted, setIsSubmitted] = useState(false);
  if (!granted.has(PERMISSIONS.manageServers) && !granted.has(stopPermission)) return null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitted(true);
    if (subject === undefined) return;
    void navigate({ to: path(consoleAreas.access, "subjects", subject.type, subject.id) });
  };
  return (
    <ConsoleSection
      title={i18n.t(`${ACCESS}.lookupTitle`)}
      description={i18n.t(`${ACCESS}.lookupDescription`)}
    >
      <form onSubmit={submit} noValidate className={STACK_CLASS}>
        <SubjectPicker
          legend={i18n.t(`${ACCESS}.lookupLegend`)}
          types={["user", "team", "service_account"]}
          value={subject}
          onChange={setSubject}
          error={isSubmitted && subject === undefined ? i18n.t(`${ACCESS}.lookupRequired`) : undefined}
        />
        <Button type="submit" variant="primary" className="self-start">
          {i18n.t(`${ACCESS}.lookupSubmit`)}
        </Button>
      </form>
    </ConsoleSection>
  );
}

/** The servers that are or were available, with observe mode and kill switches, each leading to who has access. */
function ServersSection() {
  const i18n = useI18n();
  const servers = useAllServers();
  const inEffect = useKillSwitchesInEffect({ scope: ["server"] });
  const rows = (servers.data ?? []).filter(
    (server) => server.status === "approved" || server.status === "blocked",
  );
  return (
    <ConsoleSection
      title={i18n.t(`${ACCESS}.serversTitle`)}
      description={i18n.t(`${ACCESS}.serversDescription`)}
    >
      {servers.isError ? (
        <AccessLoadFailed
          title={i18n.t(`${ACCESS}.serversFailedTitle`)}
          onRetry={() => void servers.refetch()}
        />
      ) : (
        <DataTable
          columns={serverColumns(i18n, inEffect.data)}
          rows={rows}
          getRowId={(row) => row.id}
          caption={i18n.t(`${ACCESS}.serversTitle`)}
          isLoading={servers.isPending}
          emptyState={<Text tone="muted">{i18n.t(`${ACCESS}.noServers`)}</Text>}
        />
      )}
    </ConsoleSection>
  );
}

/** A server's name linking to who has access to it, and its prefix. */
function ServerName({ server }: { readonly server: IServer }) {
  const path = useConsolePath();
  return (
    <ProseCell>
      <Link asChild>
        <RouterLink to={path(consoleAreas.access, "servers", server.id)}>{server.name}</RouterLink>
      </Link>{" "}
      <Code>{server.prefix}</Code>
    </ProseCell>
  );
}

/** The columns of the servers: name, status with the server's kill switch, mode. */
function serverColumns(
  i18n: IConsoleI18n,
  killSwitches: readonly IKillSwitch[] | undefined,
): IDataTableColumn<IServer>[] {
  return [
    { id: "name", header: i18n.t(`${ACCESS}.columnServer`), cell: (row) => <ServerName server={row} /> },
    {
      id: "status",
      header: i18n.t(`${ACCESS}.columnStatus`),
      cell: (row) => {
        const stop = killSwitches?.find((killSwitch) => killSwitch.serverId === row.id);
        return stop === undefined ? (
          <ServerStatus status={row.status} />
        ) : (
          <ProseCell>
            <StatusIndicator tone="danger">
              {i18n.t("pages.access.decision.stoppedServer", { reason: stop.reason })}
            </StatusIndicator>
          </ProseCell>
        );
      },
    },
    {
      id: "observed",
      header: i18n.t(`${ACCESS}.columnMode`),
      cell: (row) => (
        <StatusIndicator tone={row.isObserved ? "warning" : "success"}>
          {i18n.t(row.isObserved ? `${ACCESS}.observe.on` : `${ACCESS}.observe.enforced`)}
        </StatusIndicator>
      ),
    },
  ];
}
