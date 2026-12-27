import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { AccessPage } from "./AccessPage.tsx";

/** A security lead: grants, approves, reads the audit log, stops, and searches the directory. */
const securityLead = [
  PERMISSIONS.manageServers,
  PERMISSIONS.approveServers,
  PERMISSIONS.readAudit,
  PERMISSIONS.useKillSwitch,
  VIEW_DIRECTORY,
];

const meta = {
  title: "Pages/Access",
  component: AccessPage,
  parameters: {
    platform: { permissions: securityLead },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof AccessPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Servers with observe mode and kill switches, "what may a person do?" and the would-be denials. */
export const Default: Story = {};

/** A manager without the directory enters ids instead of searching. */
export const WithoutDirectory: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** An auditor sees what enforcement would have blocked, and no one to look up. */
export const AuditorOnly: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.readAudit] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** A tenant without servers, grants or would-be denials. */
export const Empty: Story = {
  parameters: {
    platform: { permissions: securityLead },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** Without any access permission the page says why it is empty; the service refuses the requests anyway. */
export const WithoutPermission: Story = { parameters: { platform: { permissions: [] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: securityLead },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
