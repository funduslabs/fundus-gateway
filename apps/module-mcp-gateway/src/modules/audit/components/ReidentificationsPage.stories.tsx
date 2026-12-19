import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { ReidentificationsPage } from "./ReidentificationsPage.tsx";

/** Someone who may re-identify, with the directory's names. */
const reidentifier = [PERMISSIONS.readAudit, PERMISSIONS.reidentifyAudit, VIEW_DIRECTORY];

const meta = {
  title: "Pages/Audit/Re-identifications",
  component: ReidentificationsPage,
  parameters: {
    platform: { permissions: reidentifier },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof ReidentificationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A request to decide and one of the session's own to reveal. */
export const Default: Story = {};

/** Nothing is open. */
export const Empty: Story = {
  parameters: {
    platform: { permissions: reidentifier },
    mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } },
  },
};

/** Reading the audit log alone is not enough. */
export const ReaderOnly: Story = { parameters: { platform: { permissions: [PERMISSIONS.readAudit] } } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: reidentifier },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
