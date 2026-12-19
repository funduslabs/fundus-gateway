import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FakeGateway } from "../../../test/fixtures/interfaces/FakeGateway.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { securityPermissions as security } from "./constants/securityPermissions.ts";
import { auditRows } from "./services/auditRows.ts";
import { cardOf as card } from "./services/cardOf.ts";
import { rowsOf } from "./services/rowsOf.ts";

afterEach(cleanup);

/** Answers the pending overview with no approval request and without re-identifications, and the rest from `gateway`. */
function withoutReidentifications(gateway: FakeGateway) {
  return async (request: Request) => {
    if (new URL(request.url).pathname.endsWith("/overview/pending")) {
      return Response.json({
        data: {
          type: "pending-overviews",
          id: "ten_test",
          attributes: {
            approvals: {
              servers: { count: 0, oldestCreatedAt: null },
              tools: { count: 0, oldestCreatedAt: null },
            },
            reidentifications: null,
          },
        },
      });
    }
    return gateway(request);
  };
}

describe("the overview's waiting requests", () => {
  it("says what waits and opens the approvals inbox", async () => {
    await openConsole("", { permissions: security, fetch: fakeGateway() });
    const pending = await card("What is waiting for me?");
    expect(
      await within(pending).findByText(
        /^1 server and 1 tool definition wait for your approval; the oldest was asked/u,
      ),
    ).toBeDefined();
    // Chris asked about the first pseudonym; the test user's own requests never wait for them.
    expect(
      within(pending).getByText(/^1 request to re-identify a caller waits for your decision/u),
    ).toBeDefined();

    fireEvent.click(within(pending).getByRole("link", { name: "Open the approvals" }));

    const inbox = await screen.findByRole("table", { name: "Approval requests" });
    expect(await rowsOf(inbox)).toHaveLength(2);
  });

  it("opens the re-identifications that wait", async () => {
    await openConsole("", { permissions: security, fetch: fakeGateway() });
    fireEvent.click(
      await within(await card("What is waiting for me?")).findByRole("link", {
        name: "Open the re-identifications",
      }),
    );

    expect(await screen.findByRole("heading", { level: 1, name: "Re-identifications" })).toBeDefined();
  });
});

describe("the overview's waiting requests the viewer may not decide", () => {
  it("leaves out what the viewer may not decide", async () => {
    await openConsole("", {
      permissions: [permissions.approveServers],
      fetch: withoutReidentifications(fakeGateway()),
    });
    const pending = await card("What is waiting for me?");

    expect(await within(pending).findByText("No approval request waits for you.")).toBeDefined();
    expect(within(pending).queryByText(/re-identify/u)).toBeNull();
    expect(within(pending).queryByRole("link", { name: "Open the re-identifications" })).toBeNull();
  });
});

describe("the overview's would-be denials", () => {
  it("links a would-be denial to its observed calls", async () => {
    const { router } = await openConsole("", { permissions: security, fetch: fakeGateway() });
    const would = await card("What would enforcement block?");
    expect(
      await within(would).findByText(
        "Enforcement would have blocked 37 calls of 5 people on 2 tools in the last 7 days.",
      ),
    ).toBeDefined();

    // The tool's current name, once its server's tools are read.
    fireEvent.click(await within(would).findByRole("link", { name: "search_pages" }));

    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ decision: "observed", tool: fixtureId("tol", 4) }),
    );
    const rows = await auditRows();
    expect(rows).toHaveLength(1);
    expect(within(rows[0]!).getByText("Observed")).toBeDefined();
  });
});

describe("the overview's names", () => {
  it("names a would-be denial's tool and server only to who may read servers", async () => {
    await openConsole("", { permissions: [permissions.readAudit], fetch: fakeGateway() });
    const would = await card("What would enforcement block?");
    const table = await within(would).findByRole("table", { name: "Would-be denials per tool" });
    const rows = await rowsOf(table);
    expect(within(rows[0]!).getByRole("link", { name: fixtureId("tol", 4) })).toBeDefined();
    expect(within(rows[0]!).getByText(fixtureId("srv", 2))).toBeDefined();
    expect(within(would).queryByText("search_pages")).toBeNull();
  });

  it("names servers, tools and virtual servers only by the viewer's current permissions", async () => {
    // The fake names everything, as an answer cached before a role changed would.
    await openConsole("", { permissions: [permissions.readAudit], fetch: fakeGateway() });
    const blocked = await card("What was blocked?");
    const byTool = await within(blocked).findByRole("table", { name: "Blocked calls per tool" });
    expect(within(byTool).getByRole("link", { name: fixtureId("tol", 1) })).toBeDefined();
    expect(within(blocked).queryByText("Jira")).toBeNull();
    const usage = await card("Which clients access which systems?");
    const byVirtualServer = await within(usage).findByRole("table", { name: "Calls per virtual server" });
    expect(within(byVirtualServer).getByRole("link", { name: fixtureId("vsr", 1) })).toBeDefined();
    expect(within(usage).queryByText("Support desk")).toBeNull();
  });
});
