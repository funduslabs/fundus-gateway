import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { unavailableGatewayHandlers } from "../../../../test/fixtures/services/unavailableGatewayHandlers.ts";
import { ApprovalsPage } from "./ApprovalsPage.tsx";

const meta = {
  title: "Pages/Approvals",
  component: ApprovalsPage,
  parameters: {
    platform: { permissions: [permissions.approveServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof ApprovalsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A changed tool definition and a new server wait for a decision. */
export const Default: Story = {};

export const Empty: Story = {
  parameters: {
    platform: { permissions: [permissions.approveServers] },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = {
  parameters: {
    platform: { permissions: [permissions.approveServers] },
    mockApi: { handlers: { gateway: unavailableGatewayHandlers() } },
  },
};

/** Without `mcp-gateway.approve_servers` the page says why it is empty; the service refuses decisions anyway. */
export const WithoutPermission: Story = {
  parameters: { platform: { permissions: [permissions.manageServers] } },
};

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.approveServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
