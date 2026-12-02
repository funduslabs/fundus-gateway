import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import ServersPage from "./ServersPage.tsx";

const meta = {
  title: "Pages/Servers",
  component: ServersPage,
  parameters: { platform: { permissions: [permissions.manageServers] } },
} satisfies Meta<typeof ServersPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Without `mcp_gateway.manage_servers` the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: { platform: { language: "de", permissions: [permissions.manageServers] } },
};
