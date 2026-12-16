import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../../services/fakeGateway.ts";
import { fixtureId } from "../../services/fixtureId.ts";
import { gatewayFixtures } from "../../constants/gatewayFixtures.ts";
import { openConsole } from "../../services/openConsole.tsx";

afterEach(cleanup);

/** Opens the console with the fake gateway, as a person who may manage servers. */
async function openVirtualServers(path: string, fixtures = gatewayFixtures) {
  return openConsole(path, { permissions: [permissions.manageServers], fetch: fakeGateway(fixtures) });
}

/** The checkbox of a tool in the picker, by the tool's name. */
function toolCheckbox(name: string): HTMLElement {
  return screen.getByRole("checkbox", { name });
}

describe("virtual servers in the console", () => {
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
  });

  it("refuses an invalid name and URL name before anything is sent", async () => {
    const { test } = await openVirtualServers("/virtual-servers/new");

    fireEvent.change(await screen.findByLabelText(/^URL name/u), { target: { value: "1-Bad" } });
    fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));

    expect(await screen.findByText("Enter a name.")).toBeDefined();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/^Name/u)));
    expect(screen.getByText(/^Use lower-case letters, digits and dashes/u)).toBeDefined();
    expect(test.requests.filter((request) => request.method !== "GET")).toEqual([]);
  });

  it("keeps a picked tool whose server is blocked meanwhile visible until it is removed", async () => {
    let jiraBlocked = false;
    const gateway = fakeGateway();
    const { test } = await openConsole("/virtual-servers/new", {
      permissions: [permissions.manageServers],
      fetch: async (request) => {
        const answer = await gateway(request);
        if (!jiraBlocked || !new URL(request.url).pathname.endsWith("/v1/servers")) return answer;
        const body = (await answer.json()) as { data: { attributes: { prefix: string; status: string } }[] };
        for (const server of body.data)
          if (server.attributes.prefix === "jira") server.attributes.status = "blocked";
        return Response.json(body);
      },
    });
    fireEvent.change(await screen.findByLabelText(/^Name/u), { target: { value: "Support" } });
    await screen.findByRole("group", { name: "Jira" });
    // Found through its description; the search stays while its server is blocked.
    fireEvent.change(screen.getByLabelText("Search tools"), { target: { value: "comments" } });
    fireEvent.click(
      within(await screen.findByRole("group", { name: "Jira" })).getByRole("checkbox", { name: "get_issue" }),
    );

    jiraBlocked = true;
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
    const submit = (name: string) => {
      fireEvent.change(screen.getByLabelText(/^Name/u), { target: { value: name } });
      fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));
    };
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

  it("shows a tool's status as unknown when the definitions cannot be read", async () => {
    const gateway = fakeGateway();
    await openConsole(`/virtual-servers/${fixtureId("vsr", 2)}`, {
      permissions: [permissions.manageServers],
      fetch: (request) =>
        new URL(request.url).pathname.endsWith("/tools")
          ? new Response(null, { status: 503 })
          : gateway(request),
    });

    expect(await screen.findByText("The status of the tools cannot be checked")).toBeDefined();
    const tools = screen.getByRole("table", { name: "Tools of the virtual server" });
    expect(await within(tools).findByText("Status unknown")).toBeDefined();
    expect(within(tools).queryByText("Available")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeDefined();
  });

  it("says when the URL name is taken", async () => {
    await openVirtualServers("/virtual-servers/new");

    fireEvent.change(await screen.findByLabelText(/^Name/u), { target: { value: "Support desk" } });
    fireEvent.click(screen.getByRole("button", { name: "Create virtual server" }));

    expect(await screen.findByText("Another virtual server already uses this URL name.")).toBeDefined();
  });

  it("lists the virtual servers with their tools, servers and unavailable tools", async () => {
    await openVirtualServers("/virtual-servers");

    const table = await screen.findByRole("table", { name: "Virtual servers" });
    const support = (await within(table).findByRole("link", { name: "Support desk" })).closest("tr")!;
    expect(within(support).getByText("5 tools")).toBeDefined();
    expect(within(support).getByText("1 unavailable")).toBeDefined();
    expect(await within(support).findByText("Jira, Confluence, Legacy CRM")).toBeDefined();
  });

  it("shows the tools of a blocked server as unavailable and who has access to its tools", async () => {
    await openVirtualServers(`/virtual-servers/${fixtureId("vsr", 1)}`);

    const tools = await screen.findByRole("table", { name: "Tools of the virtual server" });
    const crm = (await within(tools).findByText("crm__find_customer")).closest("tr")!;
    expect(await within(crm).findByText("Server blocked")).toBeDefined();
    const pages = within(tools).getByText("confluence__update_page").closest("tr")!;
    expect(await within(pages).findByText("Changed definition awaits re-approval")).toBeDefined();
    expect(screen.getByText("2 tools are unavailable")).toBeDefined();
    // Who has access: the platform team's grant on Jira's tools, linked to Jira's access.
    const grants = screen.getByRole("table", { name: "Grants on its tools" });
    const jira = await within(grants).findByRole("link", { name: "Jira" });
    expect(jira.getAttribute("href")).toBe(`/mcp-gateway/access/servers/${fixtureId("srv", 1)}`);
    expect(within(grants).getAllByRole("row")).toHaveLength(2);
  });

  it("edits the tools, keeps the URL name and refuses names that collide", async () => {
    // A tool selected from a removed Jira server, whose successor has the same prefix.
    const fixtures = {
      ...gatewayFixtures,
      virtualServers: [
        {
          ...gatewayFixtures.virtualServers[1]!,
          tools: [
            {
              toolId: fixtureId("tol", 90),
              serverId: fixtureId("srv", 90),
              name: "search_issues",
              exposedName: "jira__search_issues",
              available: false,
            },
          ],
        },
      ],
    };
    const { test } = await openVirtualServers(`/virtual-servers/${fixtureId("vsr", 2)}/edit`, fixtures);

    expect(await screen.findByRole("heading", { level: 1, name: "Edit virtual server" })).toBeDefined();
    expect(((await screen.findByLabelText(/^URL name/u)) as HTMLInputElement).readOnly).toBe(true);
    const unavailable = await screen.findByRole("group", { name: "No longer available" });
    expect(within(unavailable).getByText(/Server removed/u)).toBeDefined();

    fireEvent.click(
      within(screen.getByRole("group", { name: "Jira" })).getByRole("checkbox", { name: "search_issues" }),
    );
    expect(await screen.findByText("Several tools have the same name")).toBeDefined();
    expect(screen.getAllByText("Collision")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(test.requests.filter((request) => request.method === "PATCH")).toEqual([]);

    fireEvent.click(within(unavailable).getByRole("checkbox", { name: "search_issues" }));
    await waitFor(() => expect(screen.queryByText("Several tools have the same name")).toBeNull());
    fireEvent.change(screen.getByLabelText(/^Name/u), { target: { value: "Engineering tools" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Engineering tools" })).toBeDefined();
    const patch = test.requests.find((request) => request.method === "PATCH")!;
    expect(patch.headers.get("if-match")).toBe(`"${fixtureId("vsr", 2)}-1"`);
    const body = (await patch.clone().json()) as { data: { attributes: Record<string, unknown> } };
    expect(body.data.attributes).toEqual({
      name: "Engineering tools",
      description: "",
      tools: [{ toolId: fixtureId("tol", 1) }],
    });
  });

  it("deletes a virtual server after a confirmation", async () => {
    const { test, router } = await openVirtualServers(`/virtual-servers/${fixtureId("vsr", 2)}`);

    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete Engineering?" });
    expect(within(dialog).getByText(/\/api\/mcp-gateway\/v1\/mcp\/engineering/u)).toBeDefined();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Delete virtual server" }));
    });

    expect(await screen.findByRole("heading", { level: 1, name: "Virtual servers" })).toBeDefined();
    expect(router.state.location.pathname).toBe("/mcp-gateway/virtual-servers");
    expect(test.requests.find((request) => request.method === "DELETE")?.headers.get("if-match")).toBe(
      `"${fixtureId("vsr", 2)}-1"`,
    );
    await waitFor(() => expect(screen.queryByRole("link", { name: "Engineering" })).toBeNull());
    expect(screen.getByRole("link", { name: "Support desk" })).toBeDefined();
  });

  it("says when a virtual server does not exist", async () => {
    await openVirtualServers(`/virtual-servers/${fixtureId("vsr", 99)}`);

    expect(await screen.findByText("This virtual server does not exist")).toBeDefined();
  });
});
