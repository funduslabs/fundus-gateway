import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { securityPermissions as security } from "./constants/securityPermissions.ts";
import { auditLinkOf } from "./services/auditLinkOf.ts";
import { auditRows } from "./services/auditRows.ts";
import { cardOf as card } from "./services/cardOf.ts";
import { overviewPeriodOf } from "./services/overviewPeriodOf.ts";
import { overviewQuestions as questions } from "./services/overviewQuestions.ts";
import { overviewRangeOf } from "./services/overviewRangeOf.ts";
import { rowsOf } from "./services/rowsOf.ts";
import { visibleOverviewCards } from "./services/visibleOverviewCards.ts";

afterEach(cleanup);

describe("the cards a viewer sees", () => {
  it.each([
    [security, ["denied", "usage", "pending", "wouldBeDenied", "stopped"]],
    [[permissions.readAudit], ["denied", "usage", "wouldBeDenied"]],
    [
      [permissions.readAudit, permissions.reidentifyAudit],
      ["denied", "usage", "pending", "wouldBeDenied"],
    ],
    // Re-identifying needs the audit log too.
    [[permissions.reidentifyAudit], []],
    [[permissions.approveServers], ["pending", "stopped"]],
    [[permissions.useKillSwitch], ["stopped"]],
    [[permissions.manageServers], ["stopped"]],
    [[], []],
  ])("with %j: %j", (granted, cards) => {
    expect(visibleOverviewCards(new Set(granted))).toEqual(cards);
  });
});

describe("the overview's links", () => {
  it("narrow the audit explorer to exactly the counted range", () => {
    const range = overviewRangeOf(
      overviewPeriodOf({ period: "24h" }),
      Date.parse("2026-12-03T12:00:00.000Z"),
    );
    expect(range).toEqual({ from: "2026-12-02T12:00:00.000Z", to: "2026-12-03T12:00:00.000Z" });
    expect(auditLinkOf(range, { decision: "denied", tool: fixtureId("tol", 1) })).toEqual({
      range: "custom",
      from: range.from,
      to: range.to,
      decision: "denied",
      tool: fixtureId("tol", 1),
    });
    expect(overviewPeriodOf({ period: "1y" })).toBe("7d");
  });
});

describe("the overview", () => {
  it("answers security's questions in order and offers the stop", async () => {
    await openConsole("", { permissions: security, fetch: fakeGateway() });

    expect(await questions()).toEqual([
      "What was blocked?",
      "Which clients access which systems?",
      "What is waiting for me?",
      "What would enforcement block?",
      "Is anything stopped?",
    ]);
    const blocked = await card("What was blocked?");
    expect(
      await within(blocked).findByText(
        "3 calls of 3 people were blocked on 3 tools of 2 servers in the last 7 days.",
      ),
    ).toBeDefined();
    // Callers are counted, never named.
    for (const name of ["Ben Builder", "Chris Requester", "Ada Admin"])
      expect(screen.queryByText(name)).toBeNull();
    expect(within(await card("Is anything stopped?")).getByRole("button", { name: "Stop…" })).toBeDefined();
  });
});

describe("the overview's blocked calls", () => {
  it("links a blocked tool to its blocked calls in the audit explorer", async () => {
    const { router } = await openConsole("", { permissions: security, fetch: fakeGateway() });
    const blocked = await card("What was blocked?");
    const byTool = await within(blocked).findByRole("table", { name: "Blocked calls per tool" });
    expect((await rowsOf(byTool)).map((row) => row.textContent)).toContain("search_issuesJira11");

    fireEvent.click(within(byTool).getByRole("link", { name: "search_issues" }));

    await screen.findByRole("heading", { level: 1, name: "Audit" });
    expect(router.state.location.pathname).toBe("/mcp-gateway/audit");
    expect(router.state.location.search).toMatchObject({
      range: "custom",
      decision: "denied",
      tool: fixtureId("tol", 1),
    });
    const rows = await auditRows();
    expect(rows).toHaveLength(1);
    expect(within(rows[0]!).getByText("Blocked")).toBeDefined();
  });

  it("opens all blocked calls of the period", async () => {
    const { router } = await openConsole("", { permissions: security, fetch: fakeGateway() });
    fireEvent.click(
      await within(await card("What was blocked?")).findByRole("link", { name: "Open the blocked calls" }),
    );

    await waitFor(() => expect(router.state.location.search).toMatchObject({ decision: "denied" }));
    expect(await auditRows()).toHaveLength(3);
  });
});

describe("the overview's usage", () => {
  it("links a virtual server to the calls through it", async () => {
    const { router } = await openConsole("", { permissions: security, fetch: fakeGateway() });
    const usage = await card("Which clients access which systems?");
    expect(
      await within(usage).findByText(
        "7 calls of 4 people were recorded through 2 virtual servers to 2 servers in the last 7 days, refused ones included.",
      ),
    ).toBeDefined();
    const byVirtualServer = within(usage).getByRole("table", { name: "Calls per virtual server" });

    fireEvent.click(within(byVirtualServer).getByRole("link", { name: "Engineering" }));

    await waitFor(() =>
      expect(router.state.location.search).toMatchObject({ virtualServer: fixtureId("vsr", 2) }),
    );
    expect(await auditRows()).toHaveLength(1);
  });

  it("links a server to the calls to it", async () => {
    const { router } = await openConsole("", { permissions: security, fetch: fakeGateway() });
    const usage = await card("Which clients access which systems?");
    const byServer = await within(usage).findByRole("table", { name: "Calls per server" });

    fireEvent.click(within(byServer).getByRole("link", { name: "Confluence" }));

    await waitFor(() => expect(router.state.location.search).toMatchObject({ server: fixtureId("srv", 2) }));
    expect(await auditRows()).toHaveLength(3);
  });
});
