import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { ServerPage } from "./ServerPage.tsx";

/** A manager who may also approve: the block and unblock actions show. */
const approver = [permissions.manageServers, permissions.approveServers];

const meta = {
  title: "Pages/Servers/Server",
  component: ServerPage,
  args: { serverId: fixtureId("srv", 2) },
  parameters: { platform: { permissions: approver }, mockApi: { handlers: { gateway: gatewayHandlers() } } },
} satisfies Meta<typeof ServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Approved, with a tool whose changed definition waits for re-approval. */
export const Approved: Story = {};

/** Blocked with a reason; an approver may unblock it. */
export const Blocked: Story = { args: { serverId: fixtureId("srv", 3) } };

/** Discovered and waiting for approval. */
export const PendingApproval: Story = { args: { serverId: fixtureId("srv", 4) } };

/** Waiting for its credential before the discovery can run. */
export const WaitingForCredential: Story = { args: { serverId: fixtureId("srv", 5) } };

/** A manager who may not approve sees no block action. */
export const WithoutApproval: Story = {
  parameters: {
    platform: { permissions: [permissions.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** An approver who may not manage servers: block and approvals, no credentials or virtual servers. */
export const ApproverOnly: Story = {
  parameters: {
    platform: { permissions: [permissions.approveServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

export const Missing: Story = { args: { serverId: fixtureId("srv", 99) } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: approver },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
