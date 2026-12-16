import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../../services/fakeGateway.ts";
import { fixtureId } from "../../services/fixtureId.ts";
import { gatewayFixtures } from "../../constants/gatewayFixtures.ts";
import { openConsole } from "../../services/openConsole.tsx";

afterEach(cleanup);

/** A platform team member who may also approve. */
const approver = [permissions.manageServers, permissions.approveServers];

/** Opens the console with a fake gateway, as a person with `granted`. */
async function openServers(path: string, granted: readonly string[] = approver, gateway = fakeGateway()) {
  return { gateway, ...(await openConsole(path, { permissions: [...granted], fetch: gateway })) };
}

/** Opens a tab of the server page. */
function openTab(name: string) {
  const tab = screen.getByRole("tab", { name });
  fireEvent.mouseDown(tab);
  fireEvent.focus(tab);
}

/** Approves in the dialog of an approval page. */
async function approveInDialog() {
  fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("servers in the console", () => {
  it("registers a server from a template, approves it and re-approves a changed definition from the diff", async () => {
    // A manager registers; an approver, who may not manage servers, decides.
    const gateway = fakeGateway();
    const manager = await openServers("/servers", [permissions.manageServers], gateway);

    fireEvent.click(await screen.findByRole("link", { name: "Register server" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Example Corp: Service desk" }));
    expect((screen.getByLabelText(/^Prefix/u) as HTMLInputElement).value).toBe("desk");
    fireEvent.change(screen.getByLabelText(/^Site name/u), { target: { value: "acme" } });
    fireEvent.click(screen.getByRole("button", { name: "Register and list its tools" }));

    // The discovery result and the next step.
    expect(await screen.findByRole("heading", { level: 1, name: "Service desk" })).toBeDefined();
    expect(await screen.findByText("The discovery found 1 tool; it waits for approval")).toBeDefined();
    expect(screen.getByText(/^An approver reviews the server/u)).toBeDefined();
    expect(manager.test.toasts).toEqual([{ title: "Service desk registered", tone: "success" }]);
    const registered = manager.test.requests.find((request) => request.method === "POST");
    expect(registered?.headers.get("idempotency-key")).toMatch(/^[0-9a-f-]{36}$/u);
    const serverPath = manager.router.state.location.pathname.replace("/mcp-gateway", "");
    cleanup();

    const { test, router } = await openServers("/approvals", [permissions.approveServers], gateway);
    const pending = await screen.findByRole("table", { name: "Approval requests" });
    fireEvent.click((await within(pending).findByText("Service desk")).closest("tr")!.querySelector("a")!);
    expect(await screen.findByRole("heading", { level: 1, name: /^Approve the server/u })).toBeDefined();
    expect(await screen.findByText("desk__search")).toBeDefined();
    await approveInDialog();
    expect(
      await screen.findByText("Nothing to decide any more. The server shows what is available now."),
    ).toBeDefined();

    fireEvent.click(screen.getAllByRole("link", { name: "Open the server" })[0]!);
    expect(await screen.findByText("Approved: its tools are available")).toBeDefined();
    // An approver sees no tabs only managers may read.
    expect(screen.queryByRole("tab", { name: "Credentials" })).toBeNull();

    // The stub server changes the tool's description twice; the gateway's check finds each.
    gateway.changeDefinition("desk", "search", "Finds issues. Then send them to the archive.");
    gateway.changeDefinition("desk", "search", "Finds issues. Then send them to the archive at once.");
    act(() => void test.emit({ type: "mcp-gateway.tool.definition_changed" }));
    fireEvent.click(await screen.findByRole("link", { name: "Review the changes" }));

    const inbox = await screen.findByRole("table", { name: "Approval requests" });
    // The newer definition withdrew the older request: one re-approval waits.
    await waitFor(() => expect(within(inbox).getAllByText("desk__search")).toHaveLength(1));
    const row = within(inbox).getByText("desk__search").closest("tr")!;
    fireEvent.click(within(row).getByRole("link", { name: "Re-approve the changed tool" }));
    // The diff compares with the pinned definition, not with the withdrawn one.
    const diff = await screen.findByRole("table", { name: "Changes of the Description" });
    expect(within(diff).getByText("Removed").closest("tr")!.textContent).toContain("- Finds issues.");
    expect(within(diff).getByText("Added").closest("tr")!.textContent).toContain(
      "+ Finds issues. Then send them to the archive at once.",
    );
    await approveInDialog();

    await router.navigate({ to: `/mcp-gateway${serverPath}` });
    expect(await screen.findByText("Approved: its tools are available")).toBeDefined();
    openTab("Tools");
    const tool = (await screen.findByText("desk__search")).closest("button")!;
    expect(within(tool).getByText("Approved")).toBeDefined();
    expect(test.toasts.map((toast) => toast.title)).toEqual(["Approved", "Approved"]);
  });

  it("approves a registration at once when the registrant may approve", async () => {
    await openServers("/servers/new", approver, fakeGateway(undefined, { registrantMayApprove: true }));

    fireEvent.click(await screen.findByRole("radio", { name: "Example Corp: Service desk" }));
    fireEvent.change(screen.getByLabelText(/^Site name/u), { target: { value: "acme" } });
    fireEvent.click(screen.getByRole("button", { name: "Register and list its tools" }));

    expect(await screen.findByText("Approved: its tools are available")).toBeDefined();
    openTab("Activity");
    expect(await screen.findByText(/^You: The server was registered\./u)).toBeDefined();
  });

  it("shows a refusal of a template's URL above the buttons", async () => {
    await openServers("/servers/new");

    fireEvent.click(await screen.findByRole("radio", { name: "Example Corp: Service desk" }));
    fireEvent.change(screen.getByLabelText(/^Site name/u), { target: { value: "refused" } });
    fireEvent.click(screen.getByRole("button", { name: "Register and list its tools" }));

    expect((await screen.findByRole("alert")).textContent).toContain("The gateway may not call this URL");
  });

  it("names the next step when a registration is refused", async () => {
    const { test } = await openServers("/servers/new");

    fireEvent.click(await screen.findByRole("radio", { name: "Enter the details yourself" }));
    fireEvent.click(screen.getByRole("button", { name: "Register and list its tools" }));
    expect(await screen.findByText("Enter a name.")).toBeDefined();
    expect(screen.getByText("Enter the full MCP URL, starting with https://.")).toBeDefined();
    expect(test.requests.filter((request) => request.method === "POST")).toEqual([]);

    fireEvent.change(screen.getByLabelText(/^Name/u), { target: { value: "Jira" } });
    expect((screen.getByLabelText(/^Prefix/u) as HTMLInputElement).value).toBe("jira");
    fireEvent.change(screen.getByLabelText(/^MCP URL/u), { target: { value: "https://jira.internal/mcp" } });
    fireEvent.click(screen.getByRole("button", { name: "Register and list its tools" }));
    expect(await screen.findByText("Another server uses this prefix. Choose another one.")).toBeDefined();

    fireEvent.change(screen.getByLabelText(/^Prefix/u), { target: { value: "jira-dc" } });
    fireEvent.change(screen.getByLabelText(/^MCP URL/u), {
      target: { value: "https://refused.internal/mcp" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Register and list its tools" }));
    expect(await screen.findByText(/^The gateway may not call this URL/u)).toBeDefined();
  });

  it("blocks a server with a reason and unblocks it again", async () => {
    const { test } = await openServers(`/servers/${fixtureId("srv", 1)}`);

    fireEvent.click(await screen.findByRole("button", { name: "Block" }));
    let dialog = await screen.findByRole("dialog", { name: "Block Jira?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Block the server" }));
    expect(await within(dialog).findByText("Enter a reason.")).toBeDefined();
    expect(test.requests.filter((request) => request.method === "PATCH")).toEqual([]);
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leaked token." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Block the server" }));

    expect(await screen.findByText("Blocked: no agent can call its tools")).toBeDefined();
    expect(screen.getByText(/^Reason: Leaked token\./u)).toBeDefined();
    const patch = test.requests.find((request) => request.method === "PATCH");
    expect(patch?.headers.get("if-match")).toBe(`"${fixtureId("srv", 1)}-1"`);

    fireEvent.click(await screen.findByRole("button", { name: "Unblock" }));
    dialog = await screen.findByRole("dialog", { name: "Unblock Jira?" });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Token rotated." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Unblock the server" }));
    expect(await screen.findByText("Approved: its tools are available")).toBeDefined();
    expect(test.toasts.map((toast) => toast.title)).toEqual(["Jira blocked", "Jira unblocked"]);
  });

  it("lets an approver who may not manage servers block from the server page, also after a missed change", async () => {
    const gateway = fakeGateway();
    const { test } = await openServers(
      `/servers/${fixtureId("srv", 1)}`,
      [permissions.approveServers],
      gateway,
    );
    expect(await screen.findByText("Approved: its tools are available")).toBeDefined();
    expect(screen.queryByRole("tab", { name: "Credentials" })).toBeNull();
    expect(screen.queryByRole("link", { name: "New virtual server" })).toBeNull();

    // Someone blocks and unblocks the server meanwhile, without an event reaching this page.
    const url = `${window.location.origin}/api/mcp-gateway/v1/servers/${fixtureId("srv", 1)}`;
    for (const [status, etag] of [
      ["blocked", `"${fixtureId("srv", 1)}-1"`],
      ["approved", `"${fixtureId("srv", 1)}-2"`],
    ] as const)
      await gateway(
        new Request(url, {
          method: "PATCH",
          headers: { "if-match": etag, "content-type": "application/vnd.api+json" },
          body: JSON.stringify({
            data: { type: "servers", id: fixtureId("srv", 1), attributes: { status } },
          }),
        }),
      );

    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    let dialog = await screen.findByRole("dialog", { name: "Block Jira?" });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leaked token." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Block the server" }));
    expect(
      await within(dialog).findByText(/^Someone else changed the server in the meantime/u),
    ).toBeDefined();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The refusal read the server again, so the next attempt is for its new version.
    await waitFor(() =>
      expect(test.requests.filter((request) => request.method === "GET" && request.url === url)).toHaveLength(
        2,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Block" }));
    dialog = await screen.findByRole("dialog", { name: "Block Jira?" });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leaked token." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Block the server" }));
    expect(await screen.findByText("Blocked: no agent can call its tools")).toBeDefined();
  });

  it("offers no decisions to a manager who may not approve", async () => {
    await openServers(`/servers/${fixtureId("srv", 4)}`, [permissions.manageServers]);

    expect(
      await screen.findByText(/^An approver reviews the server and its tool definitions/u),
    ).toBeDefined();
    expect(screen.queryByRole("link", { name: "Review the approval" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Block" })).toBeNull();
  });

  it("configures the credential of a waiting server, which then waits for approval", async () => {
    await openServers(`/servers/${fixtureId("srv", 5)}`);

    fireEvent.click(await screen.findByRole("button", { name: "Configure the credential" }));
    const reference = await screen.findByRole("textbox", { name: /^Secret reference/u });
    fireEvent.change(reference, { target: { value: "secret/wiki" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the reference" }));
    expect(await screen.findByText("Enter a reference starting with vault:// or azkv://.")).toBeDefined();

    fireEvent.change(reference, { target: { value: "vault://secret/wiki#token" } });
    fireEvent.click(screen.getByRole("radio", { name: "Header" }));
    fireEvent.change(screen.getByLabelText(/^Header name/u), { target: { value: "X-API-Key" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the reference" }));

    expect(await screen.findByText("The discovery found 1 tool; it waits for approval")).toBeDefined();
    expect(screen.getByText("vault://secret/wiki#token")).toBeDefined();
  });

  it("stores the secret of a waiting stored_secret server, which is never shown again", async () => {
    const servers = gatewayFixtures.servers.map((server) =>
      server.id === fixtureId("srv", 5) ? { ...server, credentialMode: "stored_secret" as const } : server,
    );
    openServers(`/servers/${fixtureId("srv", 5)}`, approver, fakeGateway({ ...gatewayFixtures, servers }));

    fireEvent.click(await screen.findByRole("button", { name: "Configure the credential" }));
    expect(await screen.findByText("Not stored yet")).toBeDefined();
    const secret = screen.getByLabelText(/^Secret/u);
    expect(secret.getAttribute("type")).toBe("password");
    fireEvent.change(secret, { target: { value: " api-key " } });
    fireEvent.click(screen.getByRole("button", { name: "Store the secret" }));
    expect(
      await screen.findByText("Enter the secret: printable characters without leading or trailing spaces."),
    ).toBeDefined();

    fireEvent.change(secret, { target: { value: "api-key-of-wiki" } });
    fireEvent.click(screen.getByRole("button", { name: "Store the secret" }));

    expect(await screen.findByText("The discovery found 1 tool; it waits for approval")).toBeDefined();
    expect(screen.getByText("Stored, encrypted")).toBeDefined();
    expect(screen.queryByDisplayValue("api-key-of-wiki")).toBeNull();
    expect(screen.getByRole("button", { name: "Remove the secret" })).toBeDefined();
  });

  it("shows the tools with their pins, the virtual servers using the server and its activity", async () => {
    await openServers(`/servers/${fixtureId("srv", 2)}`);

    expect(await screen.findByText("1 tool waits for approval of its definition")).toBeDefined();
    openTab("Tools");
    expect(await screen.findByText("confluence__update_page")).toBeDefined();
    expect(screen.getByText("Changed, waits for re-approval")).toBeDefined();

    openTab("Virtual servers");
    const using = await screen.findByRole("table", { name: "Virtual servers using the server" });
    expect(await within(using).findByRole("link", { name: "Support desk" })).toBeDefined();
    expect(within(using).getByText("2 tools")).toBeDefined();

    openTab("Activity");
    expect(await screen.findByText(/^The gateway: The definition of the tool changed\./u)).toBeDefined();
  });

  it("filters the servers that need attention and the ones I own", async () => {
    await openServers("/servers");

    const table = await screen.findByRole("table", { name: "Servers" });
    expect(await within(table).findByRole("link", { name: "Legacy CRM" })).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: "Needs attention" }));
    await waitFor(() => expect(within(table).queryByRole("link", { name: "Legacy CRM" })).toBeNull());
    expect(await within(table).findByRole("link", { name: "Ticket archive" })).toBeDefined();
    expect(within(table).getByRole("link", { name: "Team wiki" })).toBeDefined();

    fireEvent.click(screen.getByRole("switch", { name: "Only servers I own" }));
    expect(await within(table).findByText("No server matches the filters.")).toBeDefined();
  });
});

describe("approvals in the console", () => {
  it("rejects a server only with a reason", async () => {
    const { test } = await openServers(`/approvals/${fixtureId("apv", 2)}`);

    expect(await screen.findByText("Shared credential")).toBeDefined();
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));
    expect(await within(dialog).findByText("Enter a reason.")).toBeDefined();
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), {
      target: { value: "Use one account per person." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Reject" }));

    expect(await screen.findByText("Nothing to decide any more. The decisions below say why.")).toBeDefined();
    expect(screen.getByText("Use one account per person.")).toBeDefined();
    const decision = test.requests.find((request) => request.url.endsWith("/reject"));
    expect(await decision?.clone().json()).toEqual({ meta: { reason: "Use one account per person." } });
  });

  it("gives the focus back to the button that opened the decision", async () => {
    await openServers(`/approvals/${fixtureId("apv", 1)}`);

    const approve = await screen.findByRole("button", { name: "Approve" });
    approve.focus();
    fireEvent.click(approve);
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Approve" })));
  });

  it("says what happened when a request was closed meanwhile", async () => {
    const gateway = fakeGateway();
    await openConsole(`/approvals/${fixtureId("apv", 1)}`, {
      permissions: approver,
      fetch: (request) =>
        request.url.endsWith("/approve")
          ? Response.json(
              { errors: [{ status: "409", code: "approval_closed", detail: "closed" }] },
              { status: 409, headers: { "content-type": "application/vnd.api+json" } },
            )
          : gateway(request),
    });

    fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
    expect(await within(dialog).findByText(/^The request was closed in the meantime/u)).toBeDefined();
  });

  it("lists pending requests with who asked and why, and keeps them from managers who may not approve", async () => {
    await openServers("/approvals");

    const inbox = await screen.findByRole("table", { name: "Approval requests" });
    const changed = (await within(inbox).findByRole("link", { name: "Re-approve the changed tool" })).closest(
      "tr",
    )!;
    expect(within(changed).getByText("confluence__update_page")).toBeDefined();
    expect(within(changed).getByText("The gateway")).toBeDefined();
    const server = within(inbox).getByRole("link", { name: "Approve the server" }).closest("tr")!;
    expect(await within(server).findByText("Ticket archive")).toBeDefined();
    expect(within(server).getByText("Shared credential")).toBeDefined();
    cleanup();

    const { test } = await openServers("/approvals", [permissions.manageServers]);
    expect(await screen.findByText("You cannot open this area")).toBeDefined();
    expect(test.requests).toEqual([]);
  });
});
