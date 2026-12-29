import { Alert, Button, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { FeatureOffNotice } from "../../../components/FeatureOffNotice.tsx";
import { useConnectAccount } from "../../../hooks/useConnectAccount.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useIsFeatureOff } from "../../../hooks/useIsFeatureOff.ts";
import { connectFailureKeyOf } from "../../../services/connectFailureKeyOf.ts";
import type { ICatalogConnectAccountsProps } from "../interfaces/ICatalogConnectAccountsProps.ts";
import { serversToConnectOf } from "../services/serversToConnectOf.ts";

/** Texts of `pages.catalog.detail`. */
const DETAIL = "pages.catalog.detail";

/**
 * The step before the first call: one per server whose tools need the person's own account.
 * @param props The virtual server whose tools may need the person's own accounts.
 * @returns The section, or nothing when there is nothing to connect.
 */
export function CatalogConnectAccounts({ virtualServer }: ICatalogConnectAccountsProps): ReactElement | null {
  const i18n = useI18n();
  const isOff = useIsFeatureOff("connect_accounts");
  const servers = serversToConnectOf(virtualServer);
  if (servers.length === 0) return null;
  return (
    <ConsoleSection
      title={i18n.fixed(`${DETAIL}.connectTitle`)}
      description={i18n.fixed(`${DETAIL}.connectDescription`)}
    >
      {isOff ? (
        <FeatureOffNotice feature="connect_accounts" />
      ) : (
        servers.map((server) => <ConnectAccount key={server.serverId} {...server} />)
      )}
    </ConsoleSection>
  );
}

/** Connecting the person's account at one server's target system. */
function ConnectAccount({
  serverId,
  serverName,
}: {
  readonly serverId: string;
  readonly serverName: string;
}) {
  const i18n = useI18n();
  const connect = useConnectAccount(serverId);
  return (
    <div className="flex flex-col items-start gap-2">
      <Text>{i18n.t(`${DETAIL}.connectServer`, { name: serverName })}</Text>
      {connect.isError ? (
        <Alert tone="danger" role="alert" title={i18n.fixed(`${DETAIL}.connectFailedTitle`)}>
          {i18n.fixed(connectFailureKeyOf(connect.error, DETAIL))}
        </Alert>
      ) : null}
      <Button
        isLoading={connect.isPending}
        disabled={connect.isBusy && !connect.isPending}
        onClick={connect.connect}
      >
        {i18n.t(`${DETAIL}.connect`, { name: serverName })}
      </Button>
    </div>
  );
}
