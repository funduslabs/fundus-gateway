import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
import { at, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { VIEW_DIRECTORY } from "../constants/VIEW_DIRECTORY.ts";

/** `settingsRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Settings" } satisfies Meta;

export default meta;

/** Changes the settings, with the directory's names. */
const administrator = [PERMISSIONS.manageSettings, VIEW_DIRECTORY];

/** The rule is off, as in every new tenant; several people may approve servers. */
export const Settings = at({ path: "/settings", permissions: administrator });

/** Only one person may approve servers: their own would wait for good. */
export const OneApprover = at(
  { path: "/settings", permissions: administrator },
  {
    ...gatewayFixtures,
    settings: { isSecondApproverRequired: true, serverApprovers: "one" },
    settingChanges: gatewayFixtures.settingChanges.slice(1),
  },
);

/** An auditor reads the rule and who changed it. */
export const Auditor = at({ path: "/settings", permissions: [PERMISSIONS.readAudit] });
