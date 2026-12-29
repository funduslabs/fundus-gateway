import { Alert, Button, Text } from "@fundusstack/module-sdk/components";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { FeatureOffNotice } from "../../../components/FeatureOffNotice.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConnectAccount } from "../../../hooks/useConnectAccount.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useIsFeatureOff } from "../../../hooks/useIsFeatureOff.ts";
import { connectFailureKeyOf } from "../../../services/connectFailureKeyOf.ts";
import type { IConnectionsPageProps } from "../interfaces/IConnectionsPageProps.ts";
import type { IConnectionOutcome } from "../interfaces/IConnectionOutcome.ts";
import { useReportConnection } from "../hooks/useReportConnection.ts";
import { ConnectionList } from "./ConnectionList.tsx";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.connections`. */
const TEXTS = "pages.connections";

/** Callback outcomes with their own explanation; any other code is shown as it is. */
const KNOWN_ERRORS = new Set([
  "oauth_authorization_denied",
  "oauth_state_invalid",
  "connections_unavailable",
]);

/**
 * The person's own connections to target systems: the outcome of the last
 * connection (a warning when the server that waited for it did not list its tools), connecting the account for the server a refused MCP call
 * named (the gateway's `-31004` link), and the list of connections, each
 * revocable and a broken one connectable again.
 * @param props What the query says: a server to connect to, or the outcome of a callback.
 * @returns The page.
 */
export function ConnectionsPage({
  serverId,
  connectedServerId,
  discovery,
  error,
}: IConnectionsPageProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage area={consoleAreas.connections} textKey="connections">
      <ReportConnection isConnected={connectedServerId !== undefined} error={error} />
      {connectedServerId !== undefined && discovery === undefined ? (
        <Alert tone="success" title={i18n.fixed(`${TEXTS}.connectedTitle`)}>
          {i18n.fixed(`${TEXTS}.connectedDescription`)}
        </Alert>
      ) : null}
      {connectedServerId !== undefined && discovery !== undefined ? (
        <Alert tone="warning" title={i18n.fixed(`${TEXTS}.discoveryFailedTitle`)}>
          {i18n.t(`${TEXTS}.discoveryFailedDescription`, { code: discovery })}
        </Alert>
      ) : null}
      {error !== undefined ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${TEXTS}.failedTitle`)}>
          {KNOWN_ERRORS.has(error)
            ? i18n.fixed(`${TEXTS}.errors.${error}`)
            : i18n.t(`${TEXTS}.errors.other`, { code: error })}
        </Alert>
      ) : null}
      {serverId !== undefined ? <ConnectAccount serverId={serverId} /> : null}
      <ConnectionList isOffExplained={serverId !== undefined} />
    </ConsolePage>
  );
}

/** Reports how the connection ended the browser comes back from; shows nothing. */
function ReportConnection(outcome: IConnectionOutcome) {
  useReportConnection(outcome);
  return null;
}

/** Connecting the person's account for the server a refused call or a failed callback named; off in a demo. */
function ConnectAccount({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const authorize = useConnectAccount(serverId);
  if (useIsFeatureOff("connect_accounts")) return <FeatureOffNotice feature="connect_accounts" />;
  return (
    <ConsoleSection title={i18n.fixed(`${TEXTS}.connectTitle`)}>
      <Text>{i18n.fixed(`${TEXTS}.connectDescription`)}</Text>
      {authorize.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${TEXTS}.connectFailedTitle`)}>
          {i18n.fixed(connectFailureKeyOf(authorize.error, TEXTS))}
        </Alert>
      ) : null}
      <Button
        className="self-start"
        isLoading={authorize.isPending}
        disabled={authorize.isBusy && !authorize.isPending}
        onClick={authorize.connect}
      >
        {i18n.fixed(`${TEXTS}.connect`)}
      </Button>
    </ConsoleSection>
  );
}
