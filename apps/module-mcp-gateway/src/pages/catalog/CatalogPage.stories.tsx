import type { Meta, StoryObj } from "@storybook/react-vite";
import CatalogPage from "./CatalogPage.tsx";

const meta = {
  title: "Pages/Catalog",
  component: CatalogPage,
} satisfies Meta<typeof CatalogPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const German: Story = { parameters: { platform: { language: "de" } } };
