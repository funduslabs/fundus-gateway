import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import RegisterServerPage from "./RegisterServerPage.tsx";

const meta = {
  title: "Pages/Servers/Register",
  component: RegisterServerPage,
  parameters: { platform: { permissions: [permissions.manageServers], fetch: fakeGateway() } },
} satisfies Meta<typeof RegisterServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two catalog templates and the manual registration to choose from. */
export const Default: Story = {};

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: [permissions.manageServers], fetch: fakeGateway() },
  },
};
