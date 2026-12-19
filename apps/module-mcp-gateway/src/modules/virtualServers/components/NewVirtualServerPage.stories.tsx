import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { gatewayFixtures } from "../../../../test/fixtures/constants/gatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { NewVirtualServerPage } from "./NewVirtualServerPage.tsx";

const meta = {
  title: "Pages/Virtual servers/New",
  component: NewVirtualServerPage,
  parameters: {
    platform: { permissions: [PERMISSIONS.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof NewVirtualServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Tools of the two approved servers can be picked; the blocked server's cannot. */
export const Default: Story = {};

/** No server is approved yet, so there is nothing to pick. */
export const NoApprovedServers: Story = {
  parameters: {
    platform: {
      permissions: [PERMISSIONS.manageServers],
    },
    mockApi: {
      handlers: {
        gateway: gatewayHandlers({
          ...gatewayFixtures,
          servers: gatewayFixtures.servers.filter((server) => server.status !== "approved"),
        }),
      },
    },
  },
};

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [PERMISSIONS.manageServers] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
