import type { Meta, StoryObj } from "@storybook/react-vite";
import { emptyGatewayFixtures } from "../../../../test/fixtures/constants/emptyGatewayFixtures.ts";
import { fakeFailure } from "../../../../test/fixtures/services/fakeFailure.ts";
import { fakeGateway } from "../../../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../../../test/fixtures/services/fetchHandlers.ts";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayHandlers } from "../../../../test/fixtures/services/gatewayHandlers.ts";
import { ConnectionsPage } from "./ConnectionsPage.tsx";

const meta = {
  title: "Pages/My connections",
  component: ConnectionsPage,
  parameters: { mockApi: { handlers: { gateway: gatewayHandlers() } } },
} satisfies Meta<typeof ConnectionsPage>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An active connection and a broken one, each revocable. */
export const Default: Story = {};

/** Nothing connected yet. */
export const Empty: Story = {
  parameters: { mockApi: { handlers: { gateway: gatewayHandlers(emptyGatewayFixtures) } } },
};

/** A refused MCP call linked here: the person connects their account for that server. */
export const ConnectServer: Story = { args: { serverId: fixtureId("srv", 1) } };

/** The fake gateway of the stories. */
const gateway = fakeGateway();

/** A target system that refuses the gateway as a client: connecting names the administrator's step. */
export const TargetRejected: Story = {
  args: { serverId: fixtureId("srv", 1) },
  parameters: {
    mockApi: {
      handlers: {
        gateway: fetchHandlers((request) =>
          new URL(request.url).pathname.endsWith("/connection-authorizations")
            ? Promise.resolve(fakeFailure(502, "oauth_target_rejected"))
            : gateway(request),
        ),
      },
    },
  },
};

/** Back from the target system with the account connected. */
export const Connected: Story = { args: { connectedServerId: fixtureId("srv", 1) } };

/** Connected, but the server that waited for the connection did not list its tools with it. */
export const ConnectedWithoutDiscovery: Story = {
  args: { connectedServerId: fixtureId("srv", 1), discovery: "upstream_rpc_error" },
};

/** Back from the target system, which declined. */
export const Declined: Story = {
  args: { serverId: fixtureId("srv", 1), error: "oauth_authorization_denied" },
};

export const German: Story = {
  args: { serverId: fixtureId("srv", 1), error: "oauth_state_invalid" },
  parameters: { platform: { language: "de" }, mockApi: { handlers: { gateway: gatewayHandlers() } } },
};
