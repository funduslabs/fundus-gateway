import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { gatewayFixtures } from "../../../../test/fixtures/constants/gatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { SettingsPage } from "./SettingsPage.tsx";

/** Someone who changes the settings, with the directory's names. */
const administrator = [PERMISSIONS.manageSettings, VIEW_DIRECTORY];

const meta = {
  title: "Pages/Settings",
  component: SettingsPage,
  parameters: {
    platform: { permissions: administrator },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof SettingsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The rule is off; it was switched on and off before. */
export const Default: Story = {};

/** A new organisation: nobody changed anything, and nobody may approve servers yet. */
export const NoApprover: Story = {
  parameters: {
    platform: { permissions: administrator },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** Without the directory the gateway cannot say how many people approve. */
export const UnknownApprovers: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.manageSettings] },
    mockApi: {
      handlers: {
        gateway: gatewayHandlers({
          ...gatewayFixtures,
          settings: { isSecondApproverRequired: false, serverApprovers: "unknown" },
        }),
      },
    },
  },
};

/** Without `mcp-gateway.manage_settings` or `mcp-gateway.read_audit` the page says why it is empty. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: administrator },
    mockApi: {
      handlers: {
        gateway: gatewayHandlers({
          ...gatewayFixtures,
          settings: { isSecondApproverRequired: true, serverApprovers: "one" },
        }),
      },
    },
  },
};
