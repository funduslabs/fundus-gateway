import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { gatewayFetch } from "../../testing/gatewayFetch.ts";
import { emptyGatewayFixtures } from "../../testing/gatewayFixtures.ts";
import ServersPage from "./ServersPage.tsx";

const meta = {
  title: "Pages/Servers",
  component: ServersPage,
  parameters: { platform: { permissions: [permissions.manageServers], fetch: fakeGateway() } },
} satisfies Meta<typeof ServersPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Approved, blocked and waiting servers, one waiting for its credential. */
export const Default: Story = {};

export const Empty: Story = {
  parameters: {
    platform: { permissions: [permissions.manageServers], fetch: fakeGateway(emptyGatewayFixtures) },
  },
};

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = {
  parameters: { platform: { permissions: [permissions.manageServers], fetch: gatewayFetch(503) } },
};

/** Without `mcp_gateway.manage_servers` the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.manageServers], fetch: fakeGateway() },
  },
};
