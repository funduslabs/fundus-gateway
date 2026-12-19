import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { decisionOf } from "./services/decisionOf.ts";
import { openAccess } from "./services/openAccess.ts";
import { pickSubject } from "./services/pickSubject.ts";

afterEach(cleanup);

/** The console as `openAccess` opened it. */
type Opened = Awaited<ReturnType<typeof openAccess>>;

/** Grants the support team the Jira search and checks the request. */
async function grantSupportTeam({ test }: Opened) {
  fireEvent.click(await screen.findByRole("button", { name: "Grant access" }));
  const dialog = await screen.findByRole("dialog", { name: "Grant access to Jira" });
  await pickSubject(dialog, "Team", "sup", "Support");
  fireEvent.click(within(dialog).getByRole("radio", { name: "jira__search_issues" }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Grant" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  const grants = screen.getByRole("table", { name: "Who has access" });
  expect(await within(grants).findByText("Support")).toBeDefined();
  const grant = test.requests.find((request) => request.method === "POST");
  expect(grant?.headers.get("idempotency-key")).toMatch(/^[0-9a-f-]{36}$/u);
  expect(await grant?.clone().json()).toEqual({
    data: {
      type: "permissions",
      attributes: {
        access: "tools",
        subject: { type: "team", id: fixtureId("tea", 2), includeSubteams: false },
      },
      relationships: { tool: { data: { type: "tools", id: fixtureId("tol", 1) } } },
    },
  });
}

/** What may Ben, a member of the team, do? The call is allowed through the team. */
async function lookUpBen({ router }: Opened) {
  await router.navigate({ to: "/mcp-gateway/access" });
  const lookup = (await screen.findByRole("group", { name: "Person or team" })) as HTMLElement;
  await pickSubject(lookup, "User", "ben", "Ben Builder");
  fireEvent.click(screen.getByRole("button", { name: "Show their access" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Ben Builder" })).toBeDefined();
  expect(await decisionOf("jira__search_issues")).toBe(
    "Allowed: granted to them directly or through a team.",
  );
}

/** Stops the person: the next call is denied, and the console says why. */
async function stopBen({ test }: Opened) {
  fireEvent.click(screen.getByRole("button", { name: "Stop this person" }));
  const stop = await screen.findByRole("dialog", { name: "Stop this person?" });
  fireEvent.click(within(stop).getByRole("button", { name: "Stop now" }));
  expect(await within(stop).findByText("Enter a reason.")).toBeDefined();
  fireEvent.change(within(stop).getByLabelText(/^Reason/u), { target: { value: "Leaked token." } });
  fireEvent.click(within(stop).getByRole("button", { name: "Stop now" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  await waitFor(async () =>
    expect(await decisionOf("jira__search_issues")).toBe("Blocked by kill switch: Leaked token."),
  );
  expect(screen.getByRole("button", { name: "Lift the stop" })).toBeDefined();
  const trigger = test.requests.find(
    (request) => request.url.endsWith("/kill-switches") && request.method === "POST",
  );
  expect(await trigger?.clone().json()).toEqual({
    data: {
      type: "kill-switches",
      attributes: {
        scope: "person",
        reason: "Leaked token.",
        person: { type: "user", id: fixtureId("usr", 2) },
      },
    },
  });
}

describe("access in the console", () => {
  it("grants a team, sees the call allowed, stops the person and sees the next call denied", async () => {
    const opened = await openAccess(`/access/servers/${fixtureId("srv", 1)}`);

    await grantSupportTeam(opened);
    await lookUpBen(opened);
    await stopBen(opened);
    expect(opened.test.toasts.map((toast) => toast.title)).toEqual(["Access to Jira granted", "Stopped"]);
  });

  it("revokes a grant after a confirmation", async () => {
    const { test } = await openAccess(`/access/servers/${fixtureId("srv", 1)}`);

    const grants = await screen.findByRole("table", { name: "Who has access" });
    const row = (await within(grants).findByText("Platform team")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Revoke" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Revoke this access?" });
    expect(dialog.textContent).toContain("Platform team loses Tools of the whole server.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Revoke" }));

    expect(
      await within(grants).findByText("Nobody has access yet. Grant a team access to its tools."),
    ).toBeDefined();
    const revoke = test.requests.find((request) => request.method === "DELETE");
    expect(revoke?.headers.get("if-match")).toBe(`"${fixtureId("pgr", 1)}-1"`);
  });
});

describe("a person's access in the console", () => {
  it("explains every decision in one sentence", async () => {
    await openAccess(`/access/subjects/user/${fixtureId("usr", 2)}`);

    // A grant on the tool itself.
    expect(await decisionOf("confluence__get_page")).toBe(
      "Allowed: granted to them directly or through a team.",
    );
    // No grant, but Confluence is observed.
    expect(await decisionOf("confluence__search_pages")).toMatch(
      /^No permission, but the server is in observe mode/u,
    );
    // No grant on an enforced server.
    expect(await decisionOf("jira__search_issues")).toMatch(/^No permission: neither they nor a team/u);
    // A stopped tool, with the kill switch's reason.
    expect(await decisionOf("jira__create_issue")).toBe(
      "Blocked by kill switch: Creates duplicate issues; stopped until the vendor ships the fix.",
    );
    // The direct grants, linked to their server's access.
    const grants = screen.getByRole("table", { name: "Grants they hold directly" });
    expect(await within(grants).findByRole("link", { name: "Confluence" })).toBeDefined();
  });

  it("takes an id where the session may not read the directory", async () => {
    await openAccess("/access", [permissions.manageServers]);

    const lookup = (await screen.findByRole("group", { name: "Person or team" })) as HTMLElement;
    expect(within(lookup).queryByRole("searchbox")).toBeNull();
    fireEvent.change(within(lookup).getByLabelText(/^User id/u), { target: { value: "ben" } });
    expect(await within(lookup).findByText(/^Enter an id of the platform's directory/u)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Show their access" }));
    expect(await screen.findByText("Choose a person or team.")).toBeDefined();

    fireEvent.change(within(lookup).getByLabelText(/^User id/u), { target: { value: fixtureId("usr", 2) } });
    fireEvent.click(screen.getByRole("button", { name: "Show their access" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: `User ${fixtureId("usr", 2)}` }),
    ).toBeDefined();
  });
});
