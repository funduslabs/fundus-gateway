import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { gatewayFetch } from "../../testing/gatewayFetch.ts";
import { emptyGatewayFixtures } from "../../testing/gatewayFixtures.ts";
import ApprovalsPage from "./ApprovalsPage.tsx";

const meta = {
  title: "Pages/Approvals",
  component: ApprovalsPage,
  parameters: { platform: { permissions: [permissions.approveServers], fetch: fakeGateway() } },
} satisfies Meta<typeof ApprovalsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A changed tool definition and a new server wait for a decision. */
export const Default: Story = {};

export const Empty: Story = {
  parameters: {
    platform: { permissions: [permissions.approveServers], fetch: fakeGateway(emptyGatewayFixtures) },
  },
};

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = {
  parameters: { platform: { permissions: [permissions.approveServers], fetch: gatewayFetch(503) } },
};

/** Without `mcp_gateway.approve_servers` the page says why it is empty; the service refuses decisions anyway. */
export const WithoutPermission: Story = {
  parameters: { platform: { permissions: [permissions.manageServers] } },
};

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.approveServers], fetch: fakeGateway() },
  },
};
