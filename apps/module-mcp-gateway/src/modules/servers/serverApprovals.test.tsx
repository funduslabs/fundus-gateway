import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { managingApprover as approver } from "./constants/managingApprover.ts";
import { openServers } from "./services/openServers.ts";

afterEach(cleanup);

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
});

describe("approval dialogs in the console", () => {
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
});

describe("the approvals inbox in the console", () => {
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
