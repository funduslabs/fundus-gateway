import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { AuditPage } from "./AuditPage.tsx";

/** A security analyst: reads the log and may ask for a re-identification, with the names of servers. */
const analyst = [
  PERMISSIONS.readAudit,
  PERMISSIONS.reidentifyAudit,
  PERMISSIONS.manageServers,
  VIEW_DIRECTORY,
];

const meta = {
  title: "Pages/Audit",
  component: AuditPage,
  parameters: { platform: { permissions: analyst }, mockApi: { handlers: { gateway: gatewayHandlers() } } },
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
      initialPath: "/mcp-gateway/audit?decision=denied",
    },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** The calls of one pseudonym, with the request to learn who it is. */
export const OnePseudonym: Story = {
  parameters: {
    platform: {
      permissions: analyst,
      initialPath: `/mcp-gateway/audit?principal=${fixtureId("psn", 1)}`,
    },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** A custom range whose end is before its start. */
export const InvalidRange: Story = {
  parameters: {
    platform: {
      permissions: analyst,
      initialPath:
        "/mcp-gateway/audit?range=custom&from=2026-12-02T10:00:00.000Z&to=2026-12-01T10:00:00.000Z",
    },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** Someone who reads the log only: no re-identification, ids instead of server names. */
export const ReaderOnly: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.readAudit] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** Nothing was called yet. */
export const Empty: Story = {
  parameters: {
    platform: { permissions: analyst },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** Without `mcp-gateway.read_audit` the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: analyst },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
