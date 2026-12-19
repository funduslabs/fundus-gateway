import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { unavailableGatewayHandlers } from "../../../../test/fixtures/services/unavailableGatewayHandlers.ts";
import { ServersPage } from "./ServersPage.tsx";

const meta = {
  title: "Pages/Servers",
  component: ServersPage,
  parameters: {
    platform: { permissions: [permissions.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof ServersPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Approved, blocked and waiting servers, one waiting for its credential. */
export const Default: Story = {};

export const Empty: Story = {
  parameters: {
    platform: { permissions: [permissions.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = {
  parameters: {
    platform: { permissions: [permissions.manageServers] },
    mockApi: { handlers: { gateway: unavailableGatewayHandlers() } },
  },
};

/** Without `mcp-gateway.manage_servers` the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
