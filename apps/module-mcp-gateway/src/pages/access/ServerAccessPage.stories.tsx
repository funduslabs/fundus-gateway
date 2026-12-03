import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { viewDirectory } from "../../console/PrincipalName.tsx";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { fixtureId } from "../../testing/gatewayFixtures.ts";
import { ServerAccessPage } from "./ServerAccessPage.tsx";

/** A security lead: grants, approves, reads the audit log, stops, and reads the directory's names. */
const securityLead = [
  permissions.manageServers,
  permissions.approveServers,
  permissions.readAudit,
  permissions.useKillSwitch,
  viewDirectory,
];

const meta = {
  title: "Pages/Access/Server",
  component: ServerAccessPage,
  args: { serverId: fixtureId("srv", 1) },
  parameters: { platform: { permissions: securityLead, fetch: fakeGateway() } },
} satisfies Meta<typeof ServerAccessPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Jira: a team grant, a template's recommendation and a stopped tool. */
export const Enforced: Story = {};

/** Confluence in observe mode, with what enforcement would have blocked. */
export const Observed: Story = { args: { serverId: fixtureId("srv", 2) } };

/** A manager who may neither approve nor stop: grants only, observe mode as a status. */
export const ManagerOnly: Story = {
  args: { serverId: fixtureId("srv", 2) },
  parameters: { platform: { permissions: [permissions.manageServers], fetch: fakeGateway() } },
};

/** Someone who may only stop sees the kill switches, no grants. */
export const KillSwitchOnly: Story = {
  parameters: { platform: { permissions: [permissions.useKillSwitch], fetch: fakeGateway() } },
};

export const Missing: Story = { args: { serverId: fixtureId("srv", 99) } };

export const German: Story = {
  args: { serverId: fixtureId("srv", 2) },
  parameters: { platform: { language: "de", permissions: securityLead, fetch: fakeGateway() } },
};
