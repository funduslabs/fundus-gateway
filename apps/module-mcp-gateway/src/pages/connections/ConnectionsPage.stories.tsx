import type { Meta, StoryObj } from "@storybook/react-vite";
import ConnectionsPage from "./ConnectionsPage.tsx";

const meta = {
  title: "Pages/My connections",
  component: ConnectionsPage,
} satisfies Meta<typeof ConnectionsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const German: Story = { parameters: { platform: { language: "de" } } };
