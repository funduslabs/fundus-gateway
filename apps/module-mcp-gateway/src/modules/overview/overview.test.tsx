import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { viewDirectory } from "../../components/PrincipalName.tsx";
import { fakeGateway } from "../../services/fakeGateway.ts";
import { fixtureId } from "../../constants/gatewayFixtures.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { visibleOverviewCards } from "./services/overviewCards.ts";
import { auditLinkOf, overviewPeriodOf, overviewRangeOf } from "./services/overviewPeriod.ts";

/** Security: reads and re-identifies in the audit log, approves, stops and manages servers. */
const security = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.approveServers,
  permissions.useKillSwitch,
  permissions.manageServers,
  viewDirectory,
];

afterEach(cleanup);

/** The questions the overview shows, in page order. */
async function questions(): Promise<string[]> {
  await screen.findAllByRole("heading", { level: 2 });
  return screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent ?? "");
}

/** The section of the question `name`. */
async function card(name: string): Promise<HTMLElement> {
  const heading = await screen.findByRole("heading", { level: 2, name });
  return heading.closest("section")!;
}

/** The rows of a table without its header. */
async function rowsOf(table: HTMLElement): Promise<HTMLElement[]> {
  await waitFor(() => expect(within(table).queryAllByRole("row").length).toBeGreaterThan(1));
  return within(table).getAllByRole("row").slice(1);
}

/** The rows of the audit explorer once it opened. */
async function auditRows(): Promise<HTMLElement[]> {
  return rowsOf(await screen.findByRole("table", { name: "Calls through the gateway" }));
}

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

  it("leaves out what the viewer may not decide", async () => {
    const gateway = fakeGateway();
    await openConsole("", {
      permissions: [permissions.approveServers],
      fetch: async (request) => {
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
      },
    });
    const pending = await card("What is waiting for me?");

    expect(await within(pending).findByText("No approval request waits for you.")).toBeDefined();
    expect(within(pending).queryByText(/re-identify/u)).toBeNull();
    expect(within(pending).queryByRole("link", { name: "Open the re-identifications" })).toBeNull();
  });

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

  it("shows only what the current permissions cover, whatever the answer holds", async () => {
    // The fake answers every part, as a cached answer from before a role changed would.
    await openConsole("", { permissions: [permissions.approveServers], fetch: fakeGateway() });
    const pending = await card("What is waiting for me?");
    expect(await within(pending).findByText(/wait for your approval/u)).toBeDefined();
    expect(within(pending).queryByText(/re-identify/u)).toBeNull();
    const stopped = await card("Is anything stopped?");
    expect(await within(stopped).findByText("1 server is blocked:")).toBeDefined();
    expect(within(stopped).queryByText(/Kill switches stop/u)).toBeNull();
    expect(within(stopped).queryByRole("link", { name: "Open the kill switches" })).toBeNull();
  });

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

  it("counts up to now again on request", async () => {
    const { test } = await openConsole("", { permissions: [permissions.readAudit], fetch: fakeGateway() });
    await within(await card("What was blocked?")).findByText(/were blocked/u);
    const ends = () =>
      test.requests
        .map((request) => new URL(request.url))
        .filter((url) => url.pathname.endsWith("/overview/denials"))
        .map((url) => url.searchParams.get("filter[to]"));
    expect(screen.getByText(/^Counted until /u)).toBeDefined();
    const first = ends()[0]!;
    await new Promise((resolve) => setTimeout(resolve, 5));

    fireEvent.click(screen.getByRole("button", { name: "Count up to now" }));

    await waitFor(() => expect(ends().length).toBe(2));
    expect(Date.parse(ends()[1]!)).toBeGreaterThan(Date.parse(first));
  });

  it("counts up to now again when the viewer comes back, as a call is no event", async () => {
    const { test } = await openConsole("", { permissions: [permissions.readAudit], fetch: fakeGateway() });
    await within(await card("What was blocked?")).findByText(/were blocked/u);
    const ends = () =>
      test.requests
        .map((request) => new URL(request.url))
        .filter((url) => url.pathname.endsWith("/overview/denials"))
        .map((url) => Date.parse(url.searchParams.get("filter[to]")!));
    const first = ends()[0]!;
    await new Promise((resolve) => setTimeout(resolve, 5));

    act(() => void window.dispatchEvent(new Event("visibilitychange")));

    await waitFor(() => expect(Math.max(...ends())).toBeGreaterThan(first));
  });

  it("says what is stopped and opens the kill switches", async () => {
    await openConsole("", { permissions: security, fetch: fakeGateway() });
    const stopped = await card("Is anything stopped?");
    expect(
      await within(stopped).findByText("Kill switches stop 0 servers, 1 tool and 0 people."),
    ).toBeDefined();
    expect(within(stopped).getByText("1 server is blocked:")).toBeDefined();
    // No reason is shown: it is free text and may name a person.
    expect(within(stopped).queryByText(/duplicate issues/u)).toBeNull();

    fireEvent.click(within(stopped).getByRole("link", { name: "Open the kill switches" }));

    const inEffect = await screen.findByRole("table", { name: "Stopped now" });
    expect(await rowsOf(inEffect)).toHaveLength(1);
  });

  it("opens the blocked servers", async () => {
    const { router } = await openConsole("", { permissions: security, fetch: fakeGateway() });
    fireEvent.click(
      await within(await card("Is anything stopped?")).findByRole("link", {
        name: "Open the blocked servers",
      }),
    );

    await waitFor(() => expect(router.state.location.search).toEqual({ status: "blocked" }));
    expect((await screen.findByRole("radio", { name: "Blocked" })).getAttribute("aria-checked")).toBe("true");
    const servers = await screen.findByRole("table");
    const rows = await rowsOf(servers);
    expect(rows).toHaveLength(1);
    expect(within(rows[0]!).getByText("Legacy CRM")).toBeDefined();
  });

  it("counts another period", async () => {
    const gateway = fakeGateway();
    const { router, test } = await openConsole("", { permissions: [permissions.readAudit], fetch: gateway });
    await card("What was blocked?");

    fireEvent.click(screen.getByRole("radio", { name: "Last 24 hours" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ period: "24h" }));
    expect(
      await within(await card("What was blocked?")).findByText(/blocked .* in the last 24 hours\.$/u),
    ).toBeDefined();
    const denials = test.requests
      .map((request) => new URL(request.url))
      .filter((url) => url.pathname.endsWith("/overview/denials"))
      .at(-1)!;
    const from = Date.parse(denials.searchParams.get("filter[from]")!);
    const to = Date.parse(denials.searchParams.get("filter[to]")!);
    expect(to - from).toBe(24 * 60 * 60 * 1000);
  });

  it("shows anyone without a question the way to the catalog", async () => {
    const { test } = await openConsole("");

    expect(await screen.findByText("No questions to answer for your role")).toBeDefined();
    expect(screen.getByRole("link", { name: "Open the catalog" }).getAttribute("href")).toBe(
      "/mcp-gateway/catalog",
    );
    expect(test.requests).toEqual([]);
  });

  it("explains an answer that could not be loaded and loads it again", async () => {
    let failing = true;
    const gateway = fakeGateway();
    await openConsole("", {
      permissions: [permissions.useKillSwitch],
      fetch: (request) => (failing ? new Response(null, { status: 503 }) : gateway(request)),
    });
    const stopped = await card("Is anything stopped?");
    expect(await within(stopped).findByRole("alert")).toBeDefined();

    failing = false;
    fireEvent.click(within(stopped).getByRole("button", { name: "Try again" }));

    expect(
      await within(stopped).findByText("Kill switches stop 0 servers, 1 tool and 0 people."),
    ).toBeDefined();
  });

  it("shows German texts in German", async () => {
    await openConsole("", { permissions: security, fetch: fakeGateway(), language: "de" });

    expect(await screen.findByRole("heading", { level: 2, name: "Was wurde blockiert?" })).toBeDefined();
    expect(await screen.findByText("Kill-Switches stoppen 0 Server, 1 Tool und 0 Personen.")).toBeDefined();
  });
});
