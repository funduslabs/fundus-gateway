import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IReadSettings } from "@fundusstack/mcp-gateway-sdk";
import { useSettings } from "@fundusstack/mcp-gateway-sdk/react";
import { usePlatform } from "@fundusstack/module-sdk";
import { Alert, Button, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { ConsoleSection } from "../../../components/ConsoleSection.tsx";
import { ConsolePage } from "../../../components/ConsolePage.tsx";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { SecondApproverSwitch } from "./SecondApproverSwitch.tsx";
import { SettingChanges } from "./SettingChanges.tsx";

/** Texts of `pages.settings`. */
const SETTINGS = "pages.settings";

/**
 * `/mcp-gateway/settings`: whether a server needs the approval of a second
 * person, with a hint for an organisation where too few people may approve,
 * and who changed the rule. People holding `mcp-gateway.manage_settings`
 * change it; auditors (`mcp-gateway.read_audit`) read it.
 * @returns The page.
 */
export function SettingsPage(): ReactElement {
  return (
    <ConsolePage
      area={consoleAreas.settings}
      textKey="settings"
      anyPermission={[PERMISSIONS.manageSettings, PERMISSIONS.readAudit]}
    >
      <ServerApprovals />
      <SettingChanges />
    </ConsolePage>
  );
}

/** The rule for server approvals, or why it cannot be read. */
function ServerApprovals() {
  const i18n = useI18n();
  const { permissions } = usePlatform();
  const settings = useSettings();
  if (settings.isError) {
    return (
      <Alert
        tone="danger"
        role="alert"
        title={i18n.t(`${SETTINGS}.loadFailedTitle`)}
        actions={
          <Button variant="secondary" onClick={() => void settings.refetch()}>
            {i18n.t(`${SETTINGS}.retry`)}
          </Button>
        }
      >
        {i18n.t(`${SETTINGS}.loadFailedDescription`)}
      </Alert>
    );
  }
  return (
    <>
      {settings.data === undefined ? null : <ApproversHint settings={settings.data} />}
      <ConsoleSection
        title={i18n.t(`${SETTINGS}.approvalsTitle`)}
        description={i18n.t(`${SETTINGS}.approvalsDescription`)}
      >
        {settings.data === undefined ? (
          <Text tone="muted">{i18n.t(`${SETTINGS}.loading`)}</Text>
        ) : (
          <SecondApproverSwitch
            settings={settings.data}
            canChange={permissions.has(PERMISSIONS.manageSettings)}
          />
        )}
      </ConsoleSection>
    </>
  );
}

/** That servers will wait, or already do, because fewer than two people may approve them. */
function ApproversHint({ settings }: { readonly settings: IReadSettings }) {
  const i18n = useI18n();
  const { serverApprovers } = settings;
  if (serverApprovers === "several") return null;
  const state = settings.isSecondApproverRequired ? "on" : "off";
  return (
    <Alert
      tone={serverApprovers === "unknown" ? "info" : "warning"}
      title={i18n.t(`${SETTINGS}.approvers.${serverApprovers}.title`)}
    >
      {i18n.t(`${SETTINGS}.approvers.${serverApprovers}.${state}`)}
    </Alert>
  );
}
