import type { Meta, StoryObj } from "@storybook/react-vite";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { ConnectionsPage } from "./ConnectionsPage.tsx";

const meta = {
  title: "Pages/My connections",
  component: ConnectionsPage,
  parameters: { mockApi: { handlers: { gateway: gatewayHandlers() } } },
} satisfies Meta<typeof ConnectionsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An active connection and a broken one, each revocable. */
export const Default: Story = {};

/** Nothing connected yet. */
export const Empty: Story = {
  parameters: { mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } } },
};

/** A refused MCP call linked here: the person connects their account for that server. */
export const ConnectServer: Story = { args: { serverId: fixtureId("srv", 1) } };

/** Back from the target system with the account connected. */
export const Connected: Story = { args: { connectedServerId: fixtureId("srv", 1) } };

/** Back from the target system, which declined. */
export const Declined: Story = {
  args: { serverId: fixtureId("srv", 1), error: "oauth_authorization_denied" },
};

export const German: Story = {
  args: { serverId: fixtureId("srv", 1), error: "oauth_state_invalid" },
  parameters: { platform: { language: "de" }, mockApi: { handlers: { gateway: gatewayHandlers() } } },
};
