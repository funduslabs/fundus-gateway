import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { KillSwitchesPage } from "./KillSwitchesPage.tsx";

/** Someone who may stop, with the directory's names. */
const stopper = [PERMISSIONS.useKillSwitch, VIEW_DIRECTORY];

const meta = {
  title: "Pages/Kill switches",
  component: KillSwitchesPage,
  parameters: { platform: { permissions: stopper }, mockApi: { handlers: { gateway: gatewayHandlers() } } },
} satisfies Meta<typeof KillSwitchesPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A stopped tool, and a person's stop that was lifted. */
export const Default: Story = {};

/** Nothing is stopped. */
export const Empty: Story = {
  parameters: {
    platform: { permissions: stopper },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** Without `mcp-gateway.use_kill_switch` the page says why it is empty. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: stopper },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
