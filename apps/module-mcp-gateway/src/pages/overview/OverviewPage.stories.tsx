import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { viewDirectory } from "../../console/PrincipalName.tsx";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { gatewayFetch } from "../../testing/gatewayFetch.ts";
import { emptyGatewayFixtures } from "../../testing/gatewayFixtures.ts";
import OverviewPage from "./OverviewPage.tsx";

/** Security: reads and re-identifies in the audit log, approves, stops and manages servers. */
const security = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.approveServers,
  permissions.useKillSwitch,
  permissions.manageServers,
  viewDirectory,
];

const meta = {
  title: "Pages/Overview",
  component: OverviewPage,
  parameters: { platform: { permissions: security, fetch: fakeGateway() } },
} satisfies Meta<typeof OverviewPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every question answered, for security. */
export const Security: Story = {};

/** An auditor reads the audit log's answers only. */
export const Auditor: Story = {
  parameters: { platform: { permissions: [permissions.readAudit], fetch: fakeGateway() } },
};

/** An approver sees what waits and what is stopped, without the stop itself. */
export const Approver: Story = {
  parameters: { platform: { permissions: [permissions.approveServers], fetch: fakeGateway() } },
};

/** The counts of the last 24 hours. */
export const LastDay: Story = {
  parameters: {
    platform: { permissions: security, fetch: fakeGateway(), initialPath: "/mcp-gateway?period=24h" },
  },
};

/** A tenant without calls, requests or stops yet. */
export const NothingYet: Story = {
  parameters: { platform: { permissions: security, fetch: fakeGateway(emptyGatewayFixtures) } },
};

/** A person without a console permission: the way to the catalog. */
export const BusinessUser: Story = { parameters: { platform: { permissions: [], fetch: gatewayFetch() } } };

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = {
  parameters: { platform: { permissions: security, fetch: gatewayFetch(503) } },
};

export const German: Story = {
  parameters: { platform: { permissions: security, language: "de", fetch: fakeGateway() } },
};
