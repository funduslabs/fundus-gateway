import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { gatewayFixtures } from "../../../test/fixtures/constants/gatewayFixtures.ts";
import { openConsole } from "../../services/openConsole.tsx";

/** What the console wrote to the clipboard. */
const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  // The browser leaves the console for the target system's sign-in, which jsdom cannot open.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The test platform of an open console, with the requests it saw. */
type ConsoleTest = Awaited<ReturnType<typeof openConsole>>["test"];

/** The router of an open console. */
type ConsoleRouter = Awaited<ReturnType<typeof openConsole>>["router"];

/** Finds a tool by searching the catalog and opens the setup of its virtual server, Support desk. */
async function findSearchIssuesAndSetUp(): Promise<void> {
  // Only what the person can use: Engineering offers them nothing usable.
  const table = await screen.findByRole("table", { name: "Catalog" });
  await within(table).findByText("Support desk");
  expect(within(table).queryByText("Engineering")).toBeNull();

  fireEvent.change(screen.getByRole("searchbox", { name: "Search the catalog" }), {
    target: { value: "JQL" },
  });
  await waitFor(() => expect(within(table).getByText("search_issues")).toBeDefined());
  expect(within(table).queryByText(/get_issue/u)).toBeNull();
  expect(within(table).getByText("Connect your account: Jira")).toBeDefined();
  fireEvent.click(within(table).getByRole("link", { name: "Set up Support desk" }));
}

/** On Support desk's page: the tools say what to do, and the person starts connecting their Jira account. */
async function startConnectingJira(test: ConsoleTest): Promise<void> {
  await screen.findByRole("heading", { level: 1, name: "Support desk" });
  const tools = await screen.findByRole("table", { name: "Tools" });
  const search = within(tools).getByText("search_issues").closest("tr")!;
  expect(within(search).getByText("Connect your account")).toBeDefined();
  const pages = within(tools).getByText("search_pages").closest("tr")!;
  expect(within(pages).getByText("Ask your administrator for access to this tool.")).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: "Connect your Jira account" }));
  await waitFor(() =>
    expect(
      test.requests.some(
        (request) =>
          request.method === "POST" && new URL(request.url).pathname.endsWith("/connection-authorizations"),
      ),
    ).toBe(true),
  );
}

/** The gateway returns the browser to My connections; back on Support desk, its tools are ready. */
async function returnConnected(router: ConsoleRouter): Promise<void> {
  // The gateway returns the browser to My connections once the person signed in.
  await router.navigate({
    to: "/mcp-gateway/connections",
    search: { connected: fixtureId("srv", 1) },
  });
  await screen.findByText("Account connected");
  const connections = await screen.findByRole("table", { name: "My connections" });
  expect(
    within((await within(connections).findByText("Jira")).closest("tr")!).getByText("Active"),
  ).toBeDefined();

  await router.navigate({ to: `/mcp-gateway/catalog/${fixtureId("vsr", 1)}` });
  const ready = await screen.findByRole("table", { name: "Tools" });
  await waitFor(() =>
    expect(within(within(ready).getByText("search_issues").closest("tr")!).getByText("Ready")).toBeDefined(),
  );
  expect(screen.queryByRole("button", { name: "Connect your Jira account" })).toBeNull();
}

/** Copies Claude Code's command and finds Cursor's install link. */
async function copyClientSetup(): Promise<void> {
  // Claude Code: copy the command.
  fireEvent.click(await screen.findByRole("button", { name: "Copy command" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
  expect(writeText.mock.calls[0]![0]).toMatch(
    /^claude mcp add --transport http support-desk 'https?:\/\/[^']+\/api\/mcp-gateway\/v1\/mcp\/support-desk'$/u,
  );

  // Cursor: the install link.
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Cursor" }));
  const install = await screen.findByRole("link", { name: "Add to Cursor" });
  expect(install.getAttribute("href")).toMatch(/^cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?/u);
}

describe("the catalog in the console", () => {
  it("lets a person without administrative rights find a tool, connect their account and copy the client setup", async () => {
    const { test, router } = await openConsole("/catalog", {
      fetch: fakeGateway({ ...gatewayFixtures, connections: [] }),
    });
    expect(test.platform.permissions.has("mcp-gateway.manage_servers")).toBe(false);

    await findSearchIssuesAndSetUp();
    await startConnectingJira(test);
    await returnConnected(router);
    await copyClientSetup();
  });
});

describe("the catalog's filters in the console", () => {
  it("shows the tools a person cannot use yet when asked, with why", async () => {
    await openConsole("/catalog", { fetch: fakeGateway() });

    const table = await screen.findByRole("table", { name: "Catalog" });
    await within(table).findByText("Support desk");
    expect(within(table).getByText("Nothing to connect")).toBeDefined();

    fireEvent.click(screen.getByRole("switch", { name: "Also show tools you cannot use yet" }));
    await within(table).findByText("Engineering");
    expect(
      within(within(table).getByText("Engineering").closest("tr")!).getByText("1 not available to you"),
    ).toBeDefined();
  });

  it("says when nothing is usable and how to see what exists", async () => {
    await openConsole("/catalog", {
      fetch: fakeGateway({
        ...gatewayFixtures,
        catalog: gatewayFixtures.catalog.filter((entry) => entry.slug === "engineering"),
      }),
    });

    await screen.findByText("No tools available to you yet");
    fireEvent.click(screen.getByRole("button", { name: "Show all tools" }));
    const table = await screen.findByRole("table", { name: "Catalog" });
    expect(await within(table).findByText("Engineering")).toBeDefined();
  });

  it("reads on when a page holds nothing usable but more follow", async () => {
    await openConsole("/catalog", { fetch: fakeGateway(gatewayFixtures, { catalogPageSize: 1 }) });

    // "Engineering", first by name, offers nothing usable, so the first page is empty.
    const table = await screen.findByRole("table", { name: "Catalog" });
    expect(await within(table).findByText("Support desk")).toBeDefined();
    expect(screen.queryByText("No tools available to you yet")).toBeNull();
    // The empty page was replaced, not stacked: there is no page to go back to.
    expect(screen.queryByRole("button", { name: "Previous page" })).toBeNull();
  });
});

describe("the catalog's virtual servers in the console", () => {
  it("says what to do when an account cannot be connected", async () => {
    const gateway = fakeGateway({ ...gatewayFixtures, connections: [] });
    await openConsole(`/catalog/${fixtureId("vsr", 1)}`, {
      fetch: (request) =>
        new URL(request.url).pathname.endsWith("/connection-authorizations")
          ? Response.json(
              {
                errors: [
                  { status: "409", code: "connections_unavailable", detail: "connections_unavailable" },
                ],
              },
              { status: 409, headers: { "content-type": "application/vnd.api+json" } },
            )
          : gateway(request),
    });

    fireEvent.click(await screen.findByRole("button", { name: "Connect your Jira account" }));
    expect(
      await screen.findByText(
        "The gateway cannot store connections yet. Ask your administrator to configure it.",
      ),
    ).toBeDefined();
  });

  it("names the next step for a virtual server that is not in the catalog", async () => {
    await openConsole(`/catalog/${fixtureId("vsr", 9)}`, { fetch: fakeGateway() });

    await screen.findByText("This virtual server is not in the catalog");
    expect(screen.getByRole("link", { name: "Back to the catalog" })).toBeDefined();
  });
});
