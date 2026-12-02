import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import AuditPage from "./AuditPage.tsx";

const meta = {
  title: "Pages/Audit",
  component: AuditPage,
  parameters: { platform: { permissions: [permissions.readAudit] } },
} satisfies Meta<typeof AuditPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Without `mcp_gateway.read_audit` the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: { platform: { language: "de", permissions: [permissions.readAudit] } },
};
