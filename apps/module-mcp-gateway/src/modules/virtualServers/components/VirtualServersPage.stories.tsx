import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { gatewayFixturesWithoutVirtualServers } from "../../../../test/fixtures/constants/gatewayFixturesWithoutVirtualServers.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { unavailableGatewayHandlers } from "../../../../test/fixtures/services/unavailableGatewayHandlers.ts";
import { VirtualServersPage } from "./VirtualServersPage.tsx";

const meta = {
  title: "Pages/Virtual servers",
  component: VirtualServersPage,
  parameters: {
    platform: { permissions: [PERMISSIONS.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof VirtualServersPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two virtual servers; one still selects a tool of a blocked server. */
export const Default: Story = {};

export const Empty: Story = {
  parameters: {
    platform: {
      permissions: [PERMISSIONS.manageServers],
    },
    mockApi: { handlers: { gateway: gatewayHandlers(gatewayFixturesWithoutVirtualServers) } },
  },
};

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.manageServers] },
    mockApi: { handlers: { gateway: unavailableGatewayHandlers() } },
  },
};

/** Without `mcp-gateway.manage_servers` the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [PERMISSIONS.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
