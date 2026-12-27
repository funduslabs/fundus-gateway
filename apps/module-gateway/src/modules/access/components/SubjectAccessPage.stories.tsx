import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { VIEW_DIRECTORY } from "../../../constants/VIEW_DIRECTORY.ts";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { SubjectAccessPage } from "./SubjectAccessPage.tsx";

/** A security lead who may grant, stop and read the directory's names. */
const securityLead = [PERMISSIONS.manageServers, PERMISSIONS.useKillSwitch, VIEW_DIRECTORY];

const meta = {
  title: "Pages/Access/Person or team",
  component: SubjectAccessPage,
  args: { subjectType: "user", subjectId: fixtureId("usr", 2) },
  parameters: {
    platform: { permissions: securityLead },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
} satisfies Meta<typeof SubjectAccessPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** What Ben may do: allowed, observed, no permission and stopped tools, each with its reason. */
export const Person: Story = {};

/** A team: the grants it holds. */
export const Team: Story = { args: { subjectType: "team", subjectId: fixtureId("tea", 1) } };

/** Without the directory, the person is named by kind and id. */
export const WithoutDirectory: Story = {
  parameters: {
    platform: { permissions: [PERMISSIONS.manageServers, PERMISSIONS.useKillSwitch] },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};

/** A link that names no person or team. */
export const Missing: Story = { args: { subjectType: "user", subjectId: "nobody" } };

export const German: Story = {
  parameters: {
    platform: { language: "de", permissions: securityLead },
    mockApi: { handlers: { gateway: gatewayHandlers() } },
  },
};
