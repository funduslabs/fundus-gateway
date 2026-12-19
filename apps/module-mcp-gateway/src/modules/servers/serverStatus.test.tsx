import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { FakeGateway } from "../../../test/fixtures/interfaces/FakeGateway.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openServers } from "./services/openServers.ts";

afterEach(cleanup);

/** Someone blocks and unblocks the server at `url` meanwhile, without an event reaching the page. */
async function blockAndUnblockMeanwhile(gateway: FakeGateway, url: string) {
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
}

/** Opens the block dialog of Jira and blocks it with a reason; returns the dialog. */
async function blockWithReason(): Promise<HTMLElement> {
  fireEvent.click(screen.getByRole("button", { name: "Block" }));
  const dialog = await screen.findByRole("dialog", { name: "Block Jira?" });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leaked token." } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Block the server" }));
  return dialog;
}

describe("blocking servers in the console", () => {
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
});

describe("server decisions in the console", () => {
  it("offers no decisions to a manager who may not approve", async () => {
    await openServers(`/servers/${fixtureId("srv", 4)}`, [permissions.manageServers]);

    expect(
      await screen.findByText(/^An approver reviews the server and its tool definitions/u),
    ).toBeDefined();
    expect(screen.queryByRole("link", { name: "Review the approval" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Block" })).toBeNull();
  });
});

describe("blocking servers as an approver in the console", () => {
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
    await blockAndUnblockMeanwhile(gateway, url);

    const dialog = await blockWithReason();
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
    await blockWithReason();
    expect(await screen.findByText("Blocked: no agent can call its tools")).toBeDefined();
  });
});
