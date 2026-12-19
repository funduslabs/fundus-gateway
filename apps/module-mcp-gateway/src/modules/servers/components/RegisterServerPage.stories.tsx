import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { RegisterServerPage } from "./RegisterServerPage.tsx";

const meta = {
  title: "Pages/Servers/Register",
  component: RegisterServerPage,
  parameters: {
    platform: { permissions: [permissions.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof RegisterServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two catalog templates and the manual registration to choose from. */
export const Default: Story = {};

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
