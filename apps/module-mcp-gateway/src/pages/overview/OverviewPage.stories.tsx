import type { Meta, StoryObj } from "@storybook/react-vite";
import { gatewayFetch } from "../../testing/gatewayFetch.ts";
import OverviewPage from "./OverviewPage.tsx";

const meta = {
  title: "Pages/Overview",
  component: OverviewPage,
  parameters: { platform: { fetch: gatewayFetch() } },
} satisfies Meta<typeof OverviewPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The gateway answers for the session. */
export const Connected: Story = {};

/** The gateway cannot be reached through the platform. */
export const Unavailable: Story = { parameters: { platform: { fetch: gatewayFetch(503) } } };

export const German: Story = { parameters: { platform: { language: "de", fetch: gatewayFetch() } } };
