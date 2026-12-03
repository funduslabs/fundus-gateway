import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { viewDirectory } from "../../console/PrincipalName.tsx";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { emptyGatewayFixtures, fixtureId } from "../../testing/gatewayFixtures.ts";
import AuditPage from "./AuditPage.tsx";

/** A security analyst: reads the log and may ask for a re-identification, with the names of servers. */
const analyst = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.manageServers,
  viewDirectory,
];

const meta = {
  title: "Pages/Audit",
  component: AuditPage,
  parameters: { platform: { permissions: analyst, fetch: fakeGateway() } },
} satisfies Meta<typeof AuditPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The calls of the last 24 hours: blocked, observed and allowed, by pseudonym. */
export const Default: Story = {};

/** Only the blocked calls. */
export const Denials: Story = {
  parameters: {
    platform: {
      permissions: analyst,
      fetch: fakeGateway(),
      initialPath: "/mcp-gateway/audit?decision=denied",
    },
  },
};

/** The calls of one pseudonym, with the request to learn who it is. */
export const OnePseudonym: Story = {
  parameters: {
    platform: {
      permissions: analyst,
      fetch: fakeGateway(),
      initialPath: `/mcp-gateway/audit?principal=${fixtureId("psn", 1)}`,
    },
  },
};

/** A custom range whose end is before its start. */
export const InvalidRange: Story = {
  parameters: {
    platform: {
      permissions: analyst,
      fetch: fakeGateway(),
      initialPath:
        "/mcp-gateway/audit?range=custom&from=2026-12-02T10:00:00.000Z&to=2026-12-01T10:00:00.000Z",
    },
  },
};

/** Someone who reads the log only: no re-identification, ids instead of server names. */
export const ReaderOnly: Story = {
  parameters: { platform: { permissions: [permissions.readAudit], fetch: fakeGateway() } },
};

/** Nothing was called yet. */
export const Empty: Story = {
  parameters: { platform: { permissions: analyst, fetch: fakeGateway(emptyGatewayFixtures) } },
};

/** Without `mcp_gateway.read_audit` the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: { platform: { language: "de", permissions: analyst, fetch: fakeGateway() } },
};
