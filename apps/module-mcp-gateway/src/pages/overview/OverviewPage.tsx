import { useMe } from "@funduslabs/mcp-gateway-sdk/react";
import { usePlatform } from "@funduslabs/module-sdk";
import { Alert, Spinner } from "@funduslabs/ui";
import { consoleAreas } from "../../console/consoleAreas.ts";
import { ConsolePage } from "../../console/ConsolePage.tsx";
import { PlannedArea } from "../../console/PlannedArea.tsx";

/**
 * `/mcp-gateway`: the start page. Until its question cards exist it shows
 * whether the gateway answers for this session (`GET /v1/me`).
 */
export default function OverviewPage() {
  return (
    <ConsolePage area={consoleAreas.overview} textKey="overview">
      <GatewayStatus />
      <PlannedArea icon="layout-dashboard" textKey="overview" />
    </ConsolePage>
  );
}

function GatewayStatus() {
  const { i18n } = usePlatform();
  const me = useMe();
  if (me.isPending) return <Spinner label={i18n.t("pages.overview.statusChecking")} />;
  if (me.isError) {
    return (
      <Alert tone="danger" role="alert" title={i18n.t("pages.overview.statusUnavailableTitle")}>
        {i18n.t("pages.overview.statusUnavailableDescription")}
      </Alert>
    );
  }
  return (
    <Alert tone="success" title={i18n.t("pages.overview.statusConnectedTitle")}>
      {i18n.t("pages.overview.statusConnectedDescription")}
    </Alert>
  );
}
