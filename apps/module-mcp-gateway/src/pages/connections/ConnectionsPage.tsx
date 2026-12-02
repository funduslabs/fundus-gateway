import { isFundusError } from "@funduslabs/core";
import { useMcpGatewayClient } from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
import { Alert, Button, PageSection, Text } from "@funduslabs/ui";
import { useMutation } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { PlannedArea } from "../../console/PlannedArea.tsx";

/** Texts of `pages.connections`. */
const TEXTS = "pages.connections";

/** A server id as the gateway writes it; anything else in the query is ignored. */
const SERVER_ID = /^srv_[0-9a-hjkmnp-tv-z]{26}$/u;

/** Callback outcomes with their own explanation; any other code is shown as it is. */
const KNOWN_ERRORS = new Set([
  "oauth_authorization_denied",
  "oauth_state_invalid",
  "connection_needs_user",
  "connections_unavailable",
]);

/** What the query of the page says: a server to connect to, or the outcome of a callback. */
export interface ConnectionsPageProps {
  /** `server`: the server a refused MCP call or a failed callback names. */
  readonly serverId?: string;
  /** `connected`: the server the gateway just connected the person's account to. */
  readonly connectedServerId?: string;
  /** `error`: why the last connection did not complete. */
  readonly error?: string;
}

/** A query value as text, when it is one. */
function textOf(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/** `/mcp-gateway/connections`: the query the gateway links and returns to (ADR 0025 §4, §7). */
export default function ConnectionsRoute() {
  const search: Record<string, unknown> = useSearch({ strict: false });
  const serverId = textOf(search["server"]);
  const connectedServerId = textOf(search["connected"]);
  const error = textOf(search["error"]);
  return (
    <ConnectionsPage
      {...(serverId !== undefined && SERVER_ID.test(serverId) ? { serverId } : {})}
      {...(connectedServerId !== undefined && SERVER_ID.test(connectedServerId) ? { connectedServerId } : {})}
      {...(error !== undefined && /^[a-z_]{1,64}$/u.test(error) ? { error } : {})}
    />
  );
}

/**
 * The person's own connections to target systems: the outcome of the last
 * connection, and connecting the account for the server a refused MCP call
 * named (the gateway's `-31004` link). The list and revocation follow with
 * FUN-109.
 */
export function ConnectionsPage({ serverId, connectedServerId, error }: ConnectionsPageProps) {
  const { i18n } = usePlatform();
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
      <PlannedArea icon="plug" textKey="connections" />
    </ConsolePage>
  );
}

/** Starts connecting the person's account to a server's target system and sends the browser there. */
function ConnectAccount({ serverId }: { readonly serverId: string }) {
  const { i18n } = usePlatform();
  const { client } = useMcpGatewayClient();
  const authorize = useMutation({
    mutationFn: () => client.connections.authorize(serverId),
    onSuccess: (authorization) => {
      window.location.assign(authorization.authorizationUrl);
    },
  });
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
      <Button loading={authorize.isPending} onClick={() => authorize.mutate()}>
        {i18n.t(`${TEXTS}.connect`)}
      </Button>
    </PageSection>
  );
}
