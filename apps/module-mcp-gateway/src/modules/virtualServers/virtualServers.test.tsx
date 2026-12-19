import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { gatewayFixtures } from "../../../test/fixtures/constants/gatewayFixtures.ts";
import type { GatewayFixtures } from "../../../test/fixtures/interfaces/GatewayFixtures.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { openVirtualServers } from "./services/openVirtualServers.ts";

afterEach(cleanup);

describe("virtual servers in the console: the list", () => {
  it("lists the virtual servers with their tools, servers and unavailable tools", async () => {
    await openVirtualServers("/virtual-servers");

    const table = await screen.findByRole("table", { name: "Virtual servers" });
    const support = (await within(table).findByRole("link", { name: "Support desk" })).closest("tr")!;
    expect(within(support).getByText("5 tools")).toBeDefined();
    expect(within(support).getByText("1 unavailable")).toBeDefined();
    expect(await within(support).findByText("Jira, Confluence, Legacy CRM")).toBeDefined();
  });

  it("says when a virtual server does not exist", async () => {
    await openVirtualServers(`/virtual-servers/${fixtureId("vsr", 99)}`);

    expect(await screen.findByText("This virtual server does not exist")).toBeDefined();
  });
});

describe("virtual servers in the console: the status of the tools", () => {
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
});

describe("virtual servers in the console: a blocked server", () => {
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
});

/** A tool selected from a removed Jira server, whose successor has the same prefix. */
function fixturesWithRemovedJira(): GatewayFixtures {
  return {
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
}

describe("virtual servers in the console: editing one", () => {
  it("edits the tools, keeps the URL name and refuses names that collide", async () => {
    const { test } = await openVirtualServers(
      `/virtual-servers/${fixtureId("vsr", 2)}/edit`,
      fixturesWithRemovedJira(),
    );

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
    await expectPatched(test.requests);
  });
});

/** The `PATCH` carried the version the form started from and the changed values. */
async function expectPatched(requests: readonly Request[]) {
  const patch = requests.find((request) => request.method === "PATCH")!;
  expect(patch.headers.get("if-match")).toBe(`"${fixtureId("vsr", 2)}-1"`);
  const body = (await patch.clone().json()) as { data: { attributes: Record<string, unknown> } };
  expect(body.data.attributes).toEqual({
    name: "Engineering tools",
    description: "",
    tools: [{ toolId: fixtureId("tol", 1) }],
  });
}

describe("virtual servers in the console: deleting one", () => {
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
});
