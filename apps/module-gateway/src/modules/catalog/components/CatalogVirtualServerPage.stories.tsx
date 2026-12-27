import type { Meta, StoryObj } from "@storybook/react-vite";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayFixtures } from "../../../../test/fixtures/constants/gatewayFixtures.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { CatalogVirtualServerPage } from "./CatalogVirtualServerPage.tsx";

const meta = {
  title: "Pages/Catalog/Virtual server",
  component: CatalogVirtualServerPage,
  args: { virtualServerId: fixtureId("vsr", 1) },
  parameters: { mockApi: { handlers: { gateway: gatewayHandlers() } } },
} satisfies Meta<typeof CatalogVirtualServerPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The client setup and the tools, some not usable with why and what to do; the Jira account is connected. */
export const Default: Story = {};

/** The Jira tools need the person's own Jira account first. */
export const ConnectAccount: Story = {
  parameters: {
    mockApi: { handlers: { gateway: gatewayHandlers({ ...gatewayFixtures, connections: [] }) } },
  },
};

/** A virtual server that is not in the catalog. */
export const NotFound: Story = { args: { virtualServerId: fixtureId("vsr", 9) } };

export const German: Story = {
  parameters: {
    platform: { language: "de" },
    mockApi: { handlers: { gateway: gatewayHandlers({ ...gatewayFixtures, connections: [] }) } },
  },
};
