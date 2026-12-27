import type { Meta, StoryObj } from "@storybook/react-vite";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { gatewayFixtures } from "../../../../test/fixtures/constants/gatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { unavailableGatewayHandlers } from "../../../../test/fixtures/services/unavailableGatewayHandlers.ts";
import { CatalogPage } from "./CatalogPage.tsx";

const meta = {
  title: "Pages/Catalog",
  component: CatalogPage,
  parameters: { mockApi: { handlers: { gateway: gatewayHandlers() } } },
} satisfies Meta<typeof CatalogPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The virtual servers with tools the person can use; their Jira account is connected. */
export const Default: Story = {};

/** Tools that act with the person's own Jira account, which is not connected yet. */
export const AccountNotConnected: Story = {
  parameters: {
    mockApi: { handlers: { gateway: gatewayHandlers({ ...gatewayFixtures, connections: [] }) } },
  },
};

/** Nothing offered through a virtual server yet. */
export const Empty: Story = {
  parameters: { mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } } },
};

/** The gateway does not answer. */
export const LoadFailed: Story = {
  parameters: { mockApi: { handlers: { gateway: unavailableGatewayHandlers() } } },
};

export const German: Story = {
  parameters: {
    platform: { language: "de" },
    mockApi: { handlers: { gateway: gatewayHandlers({ ...gatewayFixtures, connections: [] }) } },
  },
};
