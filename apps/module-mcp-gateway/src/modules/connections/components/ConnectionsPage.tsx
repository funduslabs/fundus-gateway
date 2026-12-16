import { Alert, Button, PageSection, Text } from "@fundusstack/ui";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConnectAccount } from "../../../hooks/useConnectAccount.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { isFundusError } from "../../../services/isFundusError.ts";
import type { IConnectionsPageProps } from "../interfaces/IConnectionsPageProps.ts";
import { ConnectionList } from "./ConnectionList.tsx";

/** Texts of `pages.connections`. */
const TEXTS = "pages.connections";

/** Callback outcomes with their own explanation; any other code is shown as it is. */
const KNOWN_ERRORS = new Set([
  "oauth_authorization_denied",
  "oauth_state_invalid",
  "connection_needs_user",
  "connections_unavailable",
]);

/**
 * The person's own connections to target systems: the outcome of the last
 * connection, connecting the account for the server a refused MCP call
 * named (the gateway's `-31004` link), and the list of connections, each
 * revocable and a broken one connectable again.
 * @param props What the query says: a server to connect to, or the outcome of a callback.
 * @returns The page.
 */
export function ConnectionsPage({ serverId, connectedServerId, error }: IConnectionsPageProps) {
  const i18n = useI18n();
  return (
    <ConsolePage area={consoleAreas.connections} textKey="connections">
      {connectedServerId !== undefined ? (
        <Alert tone="success" title={i18n.t(`${TEXTS}.connectedTitle`)}>
          {i18n.t(`${TEXTS}.connectedDescription`)}
        </Alert>
      ) : null}
      {error !== undefined ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${TEXTS}.failedTitle`)}>
          {KNOWN_ERRORS.has(error)
            ? i18n.t(`${TEXTS}.errors.${error}`)
            : i18n.t(`${TEXTS}.errors.other`, { code: error })}
        </Alert>
      ) : null}
      {serverId !== undefined ? <ConnectAccount serverId={serverId} /> : null}
      <ConnectionList />
    </ConsolePage>
  );
}

/** Connecting the person's account for the server a refused call or a failed callback named. */
function ConnectAccount({ serverId }: { readonly serverId: string }) {
  const i18n = useI18n();
  const authorize = useConnectAccount(serverId);
  return (
    <PageSection title={i18n.t(`${TEXTS}.connectTitle`)}>
      <Text>{i18n.t(`${TEXTS}.connectDescription`)}</Text>
      {authorize.isError ? (
        <Alert tone="danger" role="alert" title={i18n.t(`${TEXTS}.connectFailedTitle`)}>
          {isFundusError(authorize.error) && authorize.error.status === 404
            ? i18n.t(`${TEXTS}.connectNotFound`)
            : i18n.t(`${TEXTS}.connectFailed`)}
        </Alert>
      ) : null}
      <Button
        isLoading={authorize.isPending}
        disabled={authorize.busy && !authorize.isPending}
        onClick={authorize.connect}
      >
        {i18n.t(`${TEXTS}.connect`)}
      </Button>
    </PageSection>
  );
}
