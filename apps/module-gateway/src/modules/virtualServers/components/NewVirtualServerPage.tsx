import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import { useCreateVirtualServer } from "../hooks/useCreateVirtualServer.ts";
import { VirtualServerForm } from "./VirtualServerForm.tsx";
import { VirtualServersBreadcrumb } from "./VirtualServersBreadcrumb.tsx";
import { useUsageFlow } from "@fundusstack/module-sdk";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ReactElement } from "react";

/**
 * `/gateway/virtual-servers/new`: creates a virtual server from tools of approved servers.
 * @returns The page.
 */
export function NewVirtualServerPage(): ReactElement {
  const i18n = useI18n();
  return (
    <ConsolePage
      area={consoleAreas.virtualServers}
      textKey="virtualServers"
      title={i18n.fixed("pages.virtualServers.new.title")}
      description={i18n.fixed("pages.virtualServers.new.description")}
      breadcrumb={<VirtualServersBreadcrumb current={i18n.fixed("pages.virtualServers.new.title")} />}
    >
      <CreateVirtualServer />
    </ConsolePage>
  );
}

/**
 * The form and its save: `POST /v1/virtual-servers` with an
 * `Idempotency-Key` per set of values, so a retried request creates once;
 * then the new virtual server's page.
 */
function CreateVirtualServer() {
  const path = useConsolePath();
  const flow = useUsageFlow({ flow: "create_virtual_server" });
  const create = useCreateVirtualServer(flow);
  return (
    <VirtualServerForm
      isPending={create.isPending}
      error={create.error}
      onInvalid={() => flow.fail()}
      onSubmit={(values) => create.mutate(values)}
      cancelPath={path(consoleAreas.virtualServers)}
    />
  );
}
