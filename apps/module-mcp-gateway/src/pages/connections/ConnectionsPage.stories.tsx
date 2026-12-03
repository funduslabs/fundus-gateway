import type { Meta, StoryObj } from "@storybook/react-vite";
import { fixtureId } from "../../testing/gatewayFixtures.ts";
import { ConnectionsPage } from "./ConnectionsPage.tsx";

const meta = {
  title: "Pages/My connections",
  component: ConnectionsPage,
} satisfies Meta<typeof ConnectionsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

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
  parameters: { platform: { language: "de" } },
};
