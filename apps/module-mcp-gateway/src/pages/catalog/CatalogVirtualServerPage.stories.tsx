import type { Meta, StoryObj } from "@storybook/react-vite";
import { fakeGateway } from "../../testing/fakeGateway.ts";
import { fixtureId, gatewayFixtures } from "../../testing/gatewayFixtures.ts";
import { CatalogVirtualServerPage } from "./CatalogVirtualServerPage.tsx";

const meta = {
  title: "Pages/Catalog/Virtual server",
  component: CatalogVirtualServerPage,
  args: { virtualServerId: fixtureId("vsr", 1) },
  parameters: { platform: { fetch: fakeGateway() } },
} satisfies Meta<typeof CatalogVirtualServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The client setup and the tools, some not usable with why and what to do; the Jira account is connected. */
export const Default: Story = {};

/** The Jira tools need the person's own Jira account first. */
export const ConnectAccount: Story = {
  parameters: { platform: { fetch: fakeGateway({ ...gatewayFixtures, connections: [] }) } },
};

/** A virtual server that is not in the catalog. */
export const NotFound: Story = { args: { virtualServerId: fixtureId("vsr", 9) } };

export const German: Story = {
  parameters: { platform: { language: "de", fetch: fakeGateway({ ...gatewayFixtures, connections: [] }) } },
};
