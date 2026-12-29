import type { IVirtualServer } from "@fundusstack/gateway-sdk";
import { Alert, Button, DataTable, Text } from "@fundusstack/module-sdk/components";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useVirtualServerToolRows } from "../hooks/useVirtualServerToolRows.ts";
import { virtualServerToolColumns } from "../services/virtualServerToolColumns.tsx";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";

/** Texts of `pages.virtualServers.detail`. */
const DETAIL = "pages.virtualServers.detail";

/**
 * The tools of the virtual server with whether clients see them, and a
 * warning when some are unavailable or their status cannot be checked.
 * @param props The virtual server.
 * @returns The section with the tools table.
 */
export function VirtualServerToolsSection({
  virtualServer,
}: {
  readonly virtualServer: IVirtualServer;
}): ReactElement {
  const i18n = useI18n();
  const tools = useVirtualServerToolRows(virtualServer);
  const columns = virtualServerToolColumns(i18n);
  return (
    <ConsoleSection
      title={i18n.fixed(`${DETAIL}.toolsTitle`)}
      description={i18n.t("pages.virtualServers.toolCount", { count: virtualServer.tools.length })}
    >
      {tools.isError ? <VirtualServerToolsSectionUnknown retry={tools.retry} /> : null}
      {tools.unavailableCount === 0 ? null : (
        <Alert tone="warning" title={i18n.t(`${DETAIL}.unavailableTitle`, { count: tools.unavailableCount })}>
          {i18n.fixed(`${DETAIL}.unavailableDescription`)}
        </Alert>
      )}
      <DataTable
        columns={columns}
        rows={tools.rows}
        getRowId={(row) => row.tool.toolId}
        caption={i18n.t(`${DETAIL}.toolsCaption`)}
        isLoading={tools.isLoading}
        emptyState={<Text tone="muted">{i18n.fixed(`${DETAIL}.noTools`)}</Text>}
      />
    </ConsoleSection>
  );
}

/** That the status of the tools cannot be checked, with a retry. */
function VirtualServerToolsSectionUnknown({ retry }: { readonly retry: () => void }) {
  const i18n = useI18n();
  return (
    <Alert
      tone="warning"
      role="alert"
      title={i18n.fixed(`${DETAIL}.statusUnknownTitle`)}
      actions={
        <Button variant="secondary" onClick={retry}>
          {i18n.fixed("pages.virtualServers.retry")}
        </Button>
      }
    >
      {i18n.fixed(`${DETAIL}.statusUnknownDescription`)}
    </Alert>
  );
}
