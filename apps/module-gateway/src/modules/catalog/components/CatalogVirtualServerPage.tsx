import { useCatalogVirtualServer } from "@fundusstack/gateway-sdk/react";
import { Spinner, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ICatalogVirtualServerPageProps } from "../interfaces/ICatalogVirtualServerPageProps.ts";
import { catalogToolsInOrder } from "../services/catalogToolsInOrder.ts";
import { CatalogBreadcrumb } from "./CatalogBreadcrumb.tsx";
import { CatalogConnectAccounts } from "./CatalogConnectAccounts.tsx";
import { CatalogToolsTable } from "./CatalogToolsTable.tsx";
import { CatalogVirtualServerMissing } from "./CatalogVirtualServerMissing.tsx";
import { ClientSetupSection } from "./ClientSetupSection.tsx";

/** Texts of `pages.catalog.detail`. */
const DETAIL = "pages.catalog.detail";

/**
 * One virtual server of the catalog, for the person using it: connecting
 * their own accounts where its tools need them, setting up their MCP
 * client, and its tools with whether they can use each and, if not, what to
 * do about it.
 * @param props The virtual server the page shows.
 * @returns The page.
 */
export function CatalogVirtualServerPage({ virtualServerId }: ICatalogVirtualServerPageProps): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.catalog}
      textKey="catalog"
      title={<VirtualServerTitle virtualServerId={virtualServerId} />}
      description={i18n.fixed(`${DETAIL}.description`)}
      breadcrumb={<CatalogBreadcrumb current={<VirtualServerTitle virtualServerId={virtualServerId} />} />}
    >
      <VirtualServerDetail virtualServerId={virtualServerId} />
    </ConsolePage>
  );
}

/** The name, once it is read. */
function VirtualServerTitle({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useCatalogVirtualServer(virtualServerId);
  return <>{virtualServer.data?.name ?? i18n.fixed(`${DETAIL}.title`)}</>;
}

/** The description, the accounts to connect, the client setup and the tools. */
function VirtualServerDetail({ virtualServerId }: { readonly virtualServerId: string }) {
  const i18n = useI18n();
  const virtualServer = useCatalogVirtualServer(virtualServerId);
  if (virtualServer.isPending) return <Spinner label={i18n.t(`${DETAIL}.loading`)} />;
  if (virtualServer.isError) {
    return (
      <CatalogVirtualServerMissing error={virtualServer.error} retry={() => void virtualServer.refetch()} />
    );
  }
  return (
    <>
      {virtualServer.data.description === "" ? null : <Text>{virtualServer.data.description}</Text>}
      <CatalogConnectAccounts virtualServer={virtualServer.data} />
      <ClientSetupSection virtualServerId={virtualServerId} mcpUrl={virtualServer.data.mcpUrl} />
      <ConsoleSection
        title={i18n.fixed(`${DETAIL}.toolsTitle`)}
        description={i18n.fixed(`${DETAIL}.toolsDescription`)}
      >
        <CatalogToolsTable tools={catalogToolsInOrder(virtualServer.data.tools)} />
      </ConsoleSection>
    </>
  );
}
