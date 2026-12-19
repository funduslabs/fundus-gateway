import type { Meta } from "@storybook/react-vite";
import { approver, at, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fakeFailure } from "../../test/fixtures/services/fakeFailure.ts";
import { fakeGateway } from "../../test/fixtures/services/fakeGateway.ts";
import { fetchHandlers } from "../../test/fixtures/services/fetchHandlers.ts";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";

/** `approvalRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Approval" } satisfies Meta;

export default meta;

/** An approval request to decide. */
export const Approval = at({ path: `/approvals/${fixtureId("apv", 1)}`, permissions: approver });

/** The request to approve the ticket archive, a server with a shared credential. */
export const ServerApproval = at({ path: `/approvals/${fixtureId("apv", 2)}`, permissions: approver });

/** A fake gateway for `ClosedMeanwhile`. */
const closingGateway = fakeGateway();

/** A request someone else closed while it was open: the gateway refuses the decision. */
export const ClosedMeanwhile: typeof Approval = {
  parameters: {
    route: { path: `/approvals/${fixtureId("apv", 1)}`, permissions: approver },
    mockApi: {
      handlers: {
        gateway: fetchHandlers((request) =>
          request.url.endsWith("/approve")
            ? Promise.resolve(fakeFailure(409, "approval_closed"))
            : closingGateway(request),
        ),
      },
    },
  },
};
