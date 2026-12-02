import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { gatewayFixtures } from "../../testing/gatewayFixtures.ts";
import NewVirtualServerPage from "./NewVirtualServerPage.tsx";

const meta = {
  title: "Pages/Virtual servers/New",
  component: NewVirtualServerPage,
  parameters: { platform: { permissions: [permissions.manageServers], fetch: fakeGateway() } },
} satisfies Meta<typeof NewVirtualServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tools of the two approved servers can be picked; the blocked server's cannot. */
export const Default: Story = {};

/** No server is approved yet, so there is nothing to pick. */
export const NoApprovedServers: Story = {
  parameters: {
    platform: {
      permissions: [permissions.manageServers],
      fetch: fakeGateway({
        ...gatewayFixtures,
        servers: gatewayFixtures.servers.filter((server) => server.status !== "approved"),
      }),
    },
  },
};

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.manageServers], fetch: fakeGateway() },
  },
};
