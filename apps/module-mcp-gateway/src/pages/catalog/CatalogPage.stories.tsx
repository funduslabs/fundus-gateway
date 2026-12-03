import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { gatewayFetch } from "../../testing/gatewayFetch.ts";
import { emptyGatewayFixtures, gatewayFixtures } from "../../testing/gatewayFixtures.ts";
import CatalogPage from "./CatalogPage.tsx";

const meta = {
  title: "Pages/Catalog",
  component: CatalogPage,
  parameters: { platform: { fetch: fakeGateway() } },
} satisfies Meta<typeof CatalogPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The virtual servers with tools the person can use; their Jira account is connected. */
export const Default: Story = {};

/** Tools that act with the person's own Jira account, which is not connected yet. */
export const AccountNotConnected: Story = {
  parameters: { platform: { fetch: fakeGateway({ ...gatewayFixtures, connections: [] }) } },
};

/** Nothing offered through a virtual server yet. */
export const Empty: Story = { parameters: { platform: { fetch: fakeGateway(emptyGatewayFixtures) } } };

/** The gateway does not answer. */
export const LoadFailed: Story = { parameters: { platform: { fetch: gatewayFetch(503) } } };

export const German: Story = {
  parameters: { platform: { language: "de", fetch: fakeGateway({ ...gatewayFixtures, connections: [] }) } },
};
