import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { viewDirectory } from "../../console/PrincipalName.tsx";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { emptyGatewayFixtures } from "../../testing/gatewayFixtures.ts";
import ReidentificationsPage from "./ReidentificationsPage.tsx";

/** Someone who may re-identify, with the directory's names. */
const reidentifier = [permissions.readAudit, permissions.reidentifyAudit, viewDirectory];

const meta = {
  title: "Pages/Audit/Re-identifications",
  component: ReidentificationsPage,
  parameters: { platform: { permissions: reidentifier, fetch: fakeGateway() } },
} satisfies Meta<typeof ReidentificationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A request to decide and one of the session's own to reveal. */
export const Default: Story = {};

/** Nothing is open. */
export const Empty: Story = {
  parameters: { platform: { permissions: reidentifier, fetch: fakeGateway(emptyGatewayFixtures) } },
};

/** Reading the audit log alone is not enough. */
export const ReaderOnly: Story = { parameters: { platform: { permissions: [permissions.readAudit] } } };

export const German: Story = {
  parameters: { platform: { language: "de", permissions: reidentifier, fetch: fakeGateway() } },
};
