import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { openVirtualServers } from "./services/openVirtualServers.ts";

afterEach(cleanup);

/** The checkbox of a tool in the picker, by the tool's name. */
function toolCheckbox(name: string): HTMLElement {
  return screen.getByRole("checkbox", { name });
}

describe("virtual servers in the console: creating one", () => {
  it("creates a virtual server from tools of two approved servers and shows its MCP URL", async () => {
    const { test, router } = await openVirtualServers("/virtual-servers");

    fireEvent.click(await screen.findByRole("link", { name: "New virtual server" }));
    expect(await screen.findByRole("heading", { level: 1, name: "New virtual server" })).toBeDefined();
    fireEvent.change(screen.getByLabelText(/^Name/u), { target: { value: "Sales Assistant" } });
    expect((screen.getByLabelText(/^URL name/u) as HTMLInputElement).value).toBe("sales-assistant");

    await screen.findByRole("group", { name: "Jira" });
    // A blocked server's tools and those of a server awaiting approval cannot be picked.
    expect(screen.queryByRole("group", { name: "Legacy CRM" })).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "list_tickets" })).toBeNull();
    // A tool whose changed definition waits for re-approval can be picked, but says it is not served yet.
    expect(screen.getByText(/Changed definition awaits re-approval/u)).toBeDefined();
    fireEvent.click(toolCheckbox("search_issues"));
    fireEvent.click(toolCheckbox("get_page"));
    expect(screen.getByText("2 tools selected")).toBeDefined();
    const names = screen.getByRole("table", { name: "Names of the selected tools" });
    expect(within(names).getByText("jira__search_issues")).toBeDefined();
    expect(within(names).getByText("confluence__get_page")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));
    await expectCreated(test, router);
  });
});

/** The created virtual server's page: its MCP URL, the request with its `Idempotency-Key`, the toast, its tools. */
async function expectCreated(
  test: Awaited<ReturnType<typeof openVirtualServers>>["test"],
  router: Awaited<ReturnType<typeof openVirtualServers>>["router"],
) {
  expect(await screen.findByRole("heading", { level: 1, name: "Sales Assistant" })).toBeDefined();
  expect(
    await screen.findByDisplayValue(`${window.location.origin}/api/mcp-gateway/v1/mcp/sales-assistant`),
  ).toBeDefined();
  expect(screen.getByRole("button", { name: "Copy the MCP URL" })).toBeDefined();
  expect(router.state.location.pathname).toBe(`/mcp-gateway/virtual-servers/${fixtureId("vsr", 101)}`);
  const created = test.requests.find((request) => request.method === "POST");
  expect(created?.headers.get("idempotency-key")).toMatch(/^[0-9a-f-]{36}$/u);
  expect(test.toasts).toEqual([{ title: "Virtual server created", tone: "success" }]);
  const tools = await screen.findByRole("table", { name: "Tools of the virtual server" });
  expect(within(tools).getAllByText("Available")).toHaveLength(2);
}

describe("virtual servers in the console: refused values", () => {
  it("refuses an invalid name and URL name before anything is sent", async () => {
    const { test } = await openVirtualServers("/virtual-servers/new");

    fireEvent.change(await screen.findByLabelText(/^URL name/u), { target: { value: "1-Bad" } });
    fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));

    expect(await screen.findByText("Enter a name.")).toBeDefined();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/^Name/u)));
    expect(screen.getByText(/^Use lower-case letters, digits and dashes/u)).toBeDefined();
    expect(test.requests.filter((request) => request.method !== "GET")).toEqual([]);
  });

  it("says when the URL name is taken", async () => {
    await openVirtualServers("/virtual-servers/new");

    fireEvent.change(await screen.findByLabelText(/^Name/u), { target: { value: "Support desk" } });
    fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));

    expect(await screen.findByText("Another virtual server already uses this URL name.")).toBeDefined();
  });
});

describe("virtual servers in the console: tools that become unavailable", () => {
  it("keeps a picked tool whose server is blocked meanwhile visible until it is removed", async () => {
    const jira = { blocked: false };
    const { test } = await openConsole("/virtual-servers/new", {
      permissions: [permissions.manageServers],
      fetch: gatewayBlockingJira(jira),
    });
    fireEvent.change(await screen.findByLabelText(/^Name/u), { target: { value: "Support" } });
    await screen.findByRole("group", { name: "Jira" });
    // Found through its description; the search stays while its server is blocked.
    fireEvent.change(screen.getByLabelText("Search tools"), { target: { value: "comments" } });
    fireEvent.click(
      within(await screen.findByRole("group", { name: "Jira" })).getByRole("checkbox", { name: "get_issue" }),
    );

    jira.blocked = true;
    act(() => void test.emit({ type: "mcp-gateway.server.blocked" }));
    const gone = await screen.findByRole("group", { name: "No longer available" }, { timeout: 3000 });
    expect(within(gone).getByText(/its server was blocked or removed/u)).toBeDefined();
    expect(screen.queryByRole("group", { name: "Jira" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));
    expect(
      await screen.findByText("Remove the tools that are no longer selectable before saving."),
    ).toBeDefined();
    expect(test.requests.filter((request) => request.method === "POST")).toEqual([]);

    fireEvent.click(within(gone).getByRole("checkbox", { name: "get_issue" }));
    await waitFor(() => expect(screen.queryByRole("group", { name: "No longer available" })).toBeNull());
  });
});

/** The fake gateway, answering Jira as blocked once `jira.blocked` is set. */
function gatewayBlockingJira(jira: { blocked: boolean }) {
  const gateway = fakeGateway();
  return async (request: Request) => {
    const answer = await gateway(request);
    if (!jira.blocked || !new URL(request.url).pathname.endsWith("/v1/servers")) return answer;
    const body = (await answer.json()) as { data: { attributes: { prefix: string; status: string } }[] };
    for (const server of body.data)
      if (server.attributes.prefix === "jira") server.attributes.status = "blocked";
    return Response.json(body);
  };
}

/** Types `name` and creates the virtual server. */
function submit(name: string) {
  fireEvent.change(screen.getByLabelText(/^Name/u), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));
}

describe("virtual servers in the console: a lost answer", () => {
  it("recovers a create whose answer was lost, also after other values were tried", async () => {
    const gateway = fakeGateway();
    let posts = 0;
    const { test } = await openConsole("/virtual-servers/new", {
      permissions: [permissions.manageServers],
      fetch: async (request) => {
        const answer = await gateway(request);
        // The first create is stored, but its answer never arrives.
        if (request.method === "POST" && (posts += 1) === 1) return new Response(null, { status: 503 });
        return answer;
      },
    });
    fireEvent.change(await screen.findByLabelText(/^URL name/u), { target: { value: "sales" } });

    submit("Sales");
    expect(await screen.findByText(/^Try again in a moment/u)).toBeDefined();
    submit("Sales team");
    expect(await screen.findByText("Another virtual server already uses this URL name.")).toBeDefined();
    submit("Sales");

    expect(await screen.findByRole("heading", { level: 1, name: "Sales" })).toBeDefined();
    const keys = test.requests
      .filter((request) => request.method === "POST")
      .map((request) => request.headers.get("idempotency-key"));
    expect(keys[2]).toBe(keys[0]);
    expect(keys[1]).not.toBe(keys[0]);
  });
});
