import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { fixtureId } from "../../testing/gatewayFixtures.ts";
import { EditVirtualServerPage } from "./EditVirtualServerPage.tsx";

const meta = {
  title: "Pages/Virtual servers/Edit",
  component: EditVirtualServerPage,
  args: { virtualServerId: fixtureId("vsr", 1) },
  parameters: { platform: { permissions: [permissions.manageServers], fetch: fakeGateway() } },
} satisfies Meta<typeof EditVirtualServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The URL name is fixed; the tool of the blocked server is listed as no longer available. */
export const Default: Story = {};

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.manageServers], fetch: fakeGateway() },
  },
};
