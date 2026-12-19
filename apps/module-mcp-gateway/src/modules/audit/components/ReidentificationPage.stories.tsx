import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { ReidentificationPage } from "./ReidentificationPage.tsx";

/** Someone who may re-identify, with the directory's names. */
const reidentifier = [PERMISSIONS.readAudit, PERMISSIONS.reidentifyAudit, VIEW_DIRECTORY];

const meta = {
  title: "Pages/Audit/Re-identification",
  component: ReidentificationPage,
  args: { reidentificationId: fixtureId("rid", 1) },
  parameters: {
    platform: { permissions: reidentifier },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof ReidentificationPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Someone else's request: the session decides it as the second person. */
export const ToDecide: Story = {};

/** The session's own approved request: they may reveal the identity once. */
export const ToReveal: Story = { args: { reidentificationId: fixtureId("rid", 2) } };

/** Rejected, with the approver's comment. */
export const Rejected: Story = { args: { reidentificationId: fixtureId("rid", 3) } };

export const Missing: Story = { args: { reidentificationId: fixtureId("rid", 99) } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: reidentifier },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
