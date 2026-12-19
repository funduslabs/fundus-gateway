import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FakeGateway } from "../../../test/fixtures/interfaces/FakeGateway.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { managingApprover as approver } from "./constants/managingApprover.ts";
import { approveInDialog } from "./services/approveInDialog.ts";
import { openServers } from "./services/openServers.ts";
import { openTab } from "./services/openTab.ts";

afterEach(cleanup);

/** The test platform of an opened console. */
type TestPlatform = Awaited<ReturnType<typeof openServers>>["test"];

/** A manager registers the template's server and sees the discovery result; returns the server's path. */
async function registerFromTemplate(gateway: FakeGateway): Promise<string> {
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
  return manager.router.state.location.pathname.replace("/mcp-gateway", "");
}

/** The approver approves the registration from the inbox and opens the server. */
async function approveRegistration() {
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
}

/** The definition changes twice; the approver re-approves the newer one from the diff. */
async function reapproveChangedDefinition(gateway: FakeGateway, test: TestPlatform) {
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
}

describe("servers in the console", () => {
  it("registers a server from a template, approves it and re-approves a changed definition from the diff", async () => {
    // A manager registers; an approver, who may not manage servers, decides.
    const gateway = fakeGateway();
    const serverPath = await registerFromTemplate(gateway);
    cleanup();

    const { test, router } = await openServers("/approvals", [permissions.approveServers], gateway);
    await approveRegistration();
    await reapproveChangedDefinition(gateway, test);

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
});

describe("refused registrations in the console", () => {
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
});
