import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { ApprovalPage } from "./ApprovalPage.tsx";

const meta = {
  title: "Pages/Approvals/Approval",
  component: ApprovalPage,
  args: { approvalId: fixtureId("apv", 1) },
  parameters: {
    platform: { permissions: [permissions.approveServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof ApprovalPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A changed tool definition: the diff of its description and its arguments. */
export const ChangedDefinition: Story = {};

/** A new server with a shared credential: its URL, credential mode and tool definitions. */
export const Server: Story = { args: { approvalId: fixtureId("apv", 2) } };

/** Decided already: nothing to decide, the decision is shown. */
export const Decided: Story = { args: { approvalId: fixtureId("apv", 3) } };

export const Missing: Story = { args: { approvalId: fixtureId("apv", 99) } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.approveServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
