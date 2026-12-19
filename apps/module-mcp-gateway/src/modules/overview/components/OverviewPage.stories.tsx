import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { gatewayFetch } from "../../../../test/fixtures/services/gatewayFetch.ts";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { fetchHandlers } from "../../../../test/fixtures/services/fetchHandlers.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { unavailableGatewayHandlers } from "../../../../test/fixtures/services/unavailableGatewayHandlers.ts";
import { OverviewPage } from "./OverviewPage.tsx";

/** Security: reads and re-identifies in the audit log, approves, stops and manages servers. */
const security = [
  PERMISSIONS.readAudit,
  PERMISSIONS.reidentifyAudit,
  PERMISSIONS.approveServers,
  PERMISSIONS.useKillSwitch,
  PERMISSIONS.manageServers,
  VIEW_DIRECTORY,
];

const meta = {
  title: "Pages/Overview",
  component: OverviewPage,
  parameters: { platform: { permissions: security }, mockApi: { handlers: { gateway: gatewayHandlers() } } },
} satisfies Meta<typeof OverviewPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every question answered, for security. */
export const Security: Story = {};

/** An auditor reads the audit log's answers only. */
export const Auditor: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.readAudit] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** An approver sees what waits and what is stopped, without the stop itself. */
export const Approver: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.approveServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** The counts of the last 24 hours. */
export const LastDay: Story = {
  parameters: {
    platform: { permissions: security, initialPath: "/mcp-gateway?period=24h" },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** A tenant without calls, requests or stops yet. */
export const NothingYet: Story = {
  parameters: {
    platform: { permissions: security },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** A person without a console permission: the way to the catalog. */
export const BusinessUser: Story = {
  parameters: {
    platform: { permissions: [] },
    mockApi: { handlers: { gateway: fetchHandlers(gatewayFetch()) } },
  },
};

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = {
  parameters: {
    platform: { permissions: security },
    mockApi: { handlers: { gateway: unavailableGatewayHandlers() } },
  },
};

export const German: Story = {
  parameters: {
    platform: { permissions: security, language: "de" },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
