import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { viewDirectory } from "../../console/PrincipalName.tsx";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { emptyGatewayFixtures } from "../../testing/gatewayFixtures.ts";
import AccessPage from "./AccessPage.tsx";

/** A security lead: grants, approves, reads the audit log, stops, and searches the directory. */
const securityLead = [
  permissions.manageServers,
  permissions.approveServers,
  permissions.readAudit,
  permissions.useKillSwitch,
  viewDirectory,
];

const meta = {
  title: "Pages/Access",
  component: AccessPage,
  parameters: { platform: { permissions: securityLead, fetch: fakeGateway() } },
} satisfies Meta<typeof AccessPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Servers with observe mode and kill switches, "what may a person do?" and the would-be denials. */
export const Default: Story = {};

/** A manager without the directory enters ids instead of searching. */
export const WithoutDirectory: Story = {
  parameters: { platform: { permissions: [permissions.manageServers], fetch: fakeGateway() } },
};

/** An auditor sees what enforcement would have blocked, and no one to look up. */
export const AuditorOnly: Story = {
  parameters: { platform: { permissions: [permissions.readAudit], fetch: fakeGateway() } },
};

/** A tenant without servers, grants or would-be denials. */
export const Empty: Story = {
  parameters: { platform: { permissions: securityLead, fetch: fakeGateway(emptyGatewayFixtures) } },
};

/** Without any access permission the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: { platform: { language: "de", permissions: securityLead, fetch: fakeGateway() } },
};
