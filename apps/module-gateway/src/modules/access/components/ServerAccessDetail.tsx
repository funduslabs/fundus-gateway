import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { IServer, ITool } from "@fundusstack/gateway-sdk";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { GrantsTable } from "../../../components/GrantsTable.tsx";
import { ObserveModeSwitch } from "../../../components/ObserveModeSwitch.tsx";
import { ServerStatus } from "../../../components/ServerStatus.tsx";
import { useAllPermissions } from "../../../hooks/useAllPermissions.ts";
import { useAllServerTools } from "../../../hooks/useAllServerTools.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useKillSwitchesInEffect } from "../../../hooks/useKillSwitchesInEffect.ts";
import type { IServerAccessDetailProps } from "../interfaces/IServerAccessDetailProps.ts";
import { AccessLoadFailed } from "./AccessLoadFailed.tsx";
import { GrantDialog } from "./GrantDialog.tsx";
import { RecommendedPermissionsSection } from "./RecommendedPermissionsSection.tsx";
import { ServerToolsSection } from "./ServerToolsSection.tsx";
import { WouldBeDenialsSection } from "./WouldBeDenialsSection.tsx";

/** Texts of `pages.access.server`. */
const SERVER = "pages.access.server";

/**
 * Who has access to a server that was read, and what stops it: its status
 * and kill switch, observe mode, the grants, the recommendations, what
 * enforcement would have blocked and the tools.
 * @param props The server.
 * @returns The sections of the page.
 */
export function ServerAccessDetail({ server }: IServerAccessDetailProps): ReactElement {
  const i18n = useI18n();
  const { permissions: granted } = usePlatform();
  const tools = useAllServerTools(server.id);
  const inEffect = useKillSwitchesInEffect({ server: [server.id] });
  const serverStop = inEffect.data?.find((killSwitch) => killSwitch.scope === "server");
  return (
    <>
      <p>
        <ServerStatus status={server.status} />
      </p>
      {serverStop === undefined ? null : (
        <Alert tone="danger" title={i18n.fixed(`${SERVER}.stoppedTitle`)}>
          {i18n.t("pages.access.decision.stoppedServer", { reason: serverStop.reason })}
        </Alert>
      )}
      {server.isObserved ? (
        <Alert tone="warning" title={i18n.fixed(`${SERVER}.observedTitle`)}>
          {i18n.fixed(`${SERVER}.observedDescription`)}
        </Alert>
      ) : null}
      {granted.has(PERMISSIONS.manageServers) ? <Grants server={server} tools={tools.data ?? []} /> : null}
      <RecommendedPermissionsSection server={server} />
      <ConsoleSection
        title={i18n.fixed(`${SERVER}.observeTitle`)}
        description={i18n.fixed(`${SERVER}.observeDescription`)}
      >
        <ObserveModeSwitch server={server} />
      </ConsoleSection>
      <WouldBeDenialsSection serverId={server.id} />
      <ServerToolsSection tools={tools} killSwitches={inEffect.data} />
    </>
  );
}

/** Who has access to the server, with grant and revoke. */
function Grants({ server, tools }: { readonly server: IServer; readonly tools: readonly ITool[] }) {
  const i18n = useI18n();
  const grants = useAllPermissions({ server: [server.id] });
  return (
    <ConsoleSection
      title={i18n.fixed(`${SERVER}.grantsTitle`)}
      description={i18n.fixed(`${SERVER}.grantsDescription`)}
      actions={server.status === "approved" ? <GrantDialog server={server} tools={tools} /> : undefined}
    >
      {grants.isError ? (
        <AccessLoadFailed
          title={i18n.fixed(`${SERVER}.grantsFailedTitle`)}
          onRetry={() => void grants.refetch()}
        />
      ) : (
        <GrantsTable
          grants={grants.data ?? []}
          caption={i18n.t(`${SERVER}.grantsTitle`)}
          tools={tools}
          isLoading={grants.isPending}
          empty={i18n.fixed(`${SERVER}.noGrants`)}
        />
      )}
    </ConsoleSection>
  );
}
