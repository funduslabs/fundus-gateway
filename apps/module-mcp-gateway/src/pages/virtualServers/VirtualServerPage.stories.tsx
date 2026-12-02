import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { fixtureId } from "../../testing/gatewayFixtures.ts";
import { VirtualServerPage } from "./VirtualServerPage.tsx";

const meta = {
  title: "Pages/Virtual servers/Detail",
  component: VirtualServerPage,
  args: { virtualServerId: fixtureId("vsr", 1) },
  parameters: { platform: { permissions: [permissions.manageServers], fetch: fakeGateway() } },
} satisfies Meta<typeof VirtualServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Its MCP URL and tools; the tool of the blocked server is unavailable. */
export const Default: Story = {};

export const NotFound: Story = { args: { virtualServerId: fixtureId("vsr", 99) } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.manageServers], fetch: fakeGateway() },
  },
};
