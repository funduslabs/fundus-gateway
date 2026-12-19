import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openAccess } from "./services/openAccess.ts";
import { pickSubject } from "./services/pickSubject.ts";

afterEach(cleanup);

describe("a server's access in the console", () => {
  it("applies a template's recommended permission to a team", async () => {
    const { test } = await openAccess(`/access/servers/${fixtureId("srv", 1)}`);

    expect(
      await screen.findByText("Search and read issues: for the teams that work with Jira."),
    ).toBeDefined();
    expect(
      screen.getByText("The server does not list list_projects; nothing is granted for them."),
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    const dialog = await screen.findByRole("dialog", { name: "Apply the recommendation" });
    await pickSubject(dialog, "Team", "sup", "Support");
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const grants = screen.getByRole("table", { name: "Who has access" });
    await waitFor(() => expect(within(grants).getAllByText("Support")).toHaveLength(2));
    const applied = test.requests.find((request) => request.url.endsWith("/apply-recommended-permissions"));
    expect(applied?.headers.get("if-match")).toBe(`"recommendations:${fixtureId("srv", 1)}-1"`);
  });

  it("offers observe mode only to approvers and the kill switch only to people who may stop", async () => {
    await openAccess(`/access/servers/${fixtureId("srv", 2)}`, [permissions.manageServers]);

    expect(await screen.findByRole("table", { name: "Who has access" })).toBeDefined();
    expect(screen.getByText("Observed")).toBeDefined();
    expect(screen.queryByRole("switch", { name: "Observe mode" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Stop the server" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });
});

/** Switches observe mode of Confluence off and checks the request and the switch. */
async function enforceConfluence({ test }: Awaited<ReturnType<typeof openAccess>>) {
  fireEvent.click(screen.getByRole("switch", { name: "Observe mode" }));
  const dialog = await screen.findByRole("alertdialog", { name: "Enforce the permissions of Confluence?" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Enforce" }));

  await waitFor(() => expect(screen.queryByText("Observe mode is on")).toBeNull());
  expect(
    (screen.getByRole("switch", { name: "Observe mode" }) as HTMLButtonElement).getAttribute("aria-checked"),
  ).toBe("false");
  const patch = test.requests.find((request) => request.method === "PATCH");
  expect(patch?.headers.get("if-match")).toBe(`"${fixtureId("srv", 2)}-1"`);
  expect(await patch?.clone().json()).toEqual({
    data: { type: "servers", id: fixtureId("srv", 2), attributes: { observed: false } },
  });
  expect(test.toasts.map((toast) => toast.title)).toEqual(["Confluence enforces its permissions"]);
}

describe("observe mode in the console", () => {
  it("switches observe mode off after a confirmation and shows what enforcement would have blocked", async () => {
    const opened = await openAccess(`/access/servers/${fixtureId("srv", 2)}`);

    expect(await screen.findByText("Observe mode is on")).toBeDefined();
    expect(
      await screen.findByText(
        "Enforcement would have blocked 37 calls of 5 people on 2 tools in the last 7 days.",
      ),
    ).toBeDefined();
    const records = screen.getAllByRole("link", { name: "Open the audit records" })[0]!;
    const href = new URL(records.getAttribute("href")!, window.location.origin);
    expect(href.pathname).toBe("/mcp-gateway/audit");
    expect(href.searchParams.get("decision")).toBe("observed");
    expect(href.searchParams.get("tool")).toBe(fixtureId("tol", 4));

    await enforceConfluence(opened);
  });

  it("summarises the would-be denials of the tenant for auditors only", async () => {
    await openAccess("/access", [permissions.readAudit]);

    expect(
      await screen.findByText(
        "Enforcement would have blocked 37 calls of 5 people on 2 tools in the last 7 days.",
      ),
    ).toBeDefined();
    const table = screen.getByRole("table", { name: "Would-be denials per tool" });
    expect(within(table).getByText("search_pages")).toBeDefined();
    expect(screen.queryByRole("group", { name: "Person or team" })).toBeNull();
    cleanup();

    await openAccess("/access", [permissions.manageServers]);
    expect(await screen.findByRole("table", { name: "Who has access to which server" })).toBeDefined();
    expect(screen.queryByText("What enforcement would have blocked")).toBeNull();
  });
});

describe("access forms", () => {
  it("drops the chosen grantee when the search changes", async () => {
    const { test } = await openAccess(`/access/servers/${fixtureId("srv", 1)}`);

    fireEvent.click(await screen.findByRole("button", { name: "Grant access" }));
    const dialog = await screen.findByRole("dialog", { name: "Grant access to Jira" });
    await pickSubject(dialog, "Team", "sup", "Support");
    fireEvent.change(within(dialog).getByRole("searchbox"), { target: { value: "platf" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Grant" }));

    expect(await within(dialog).findByText("Choose who receives the access.")).toBeDefined();
    expect(test.requests.filter((request) => request.method === "POST")).toEqual([]);
  });

  it("gives the focus back to the observe-mode switch when the confirmation closes", async () => {
    await openAccess(`/access/servers/${fixtureId("srv", 2)}`);

    fireEvent.click(await screen.findByRole("switch", { name: "Observe mode" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("switch", { name: "Observe mode" })),
    );
  });
});
