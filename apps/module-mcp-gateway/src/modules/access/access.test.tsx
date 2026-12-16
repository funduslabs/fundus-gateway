import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { viewDirectory } from "../../components/PrincipalName.tsx";
import { fakeGateway } from "../../services/fakeGateway.ts";
import { fixtureId } from "../../constants/gatewayFixtures.ts";
import { openConsole } from "../../services/openConsole.tsx";

afterEach(cleanup);

/** A security lead: manages access, approves, reads the audit log, stops, and reads the directory. */
const securityLead = [
  permissions.manageServers,
  permissions.approveServers,
  permissions.readAudit,
  permissions.useKillSwitch,
  viewDirectory,
];

/** Opens the console with a fake gateway, as a person with `granted`. */
async function openAccess(path: string, granted: readonly string[] = securityLead, gateway = fakeGateway()) {
  return { gateway, ...(await openConsole(path, { permissions: [...granted], fetch: gateway })) };
}

/** Searches the directory in a subject picker and chooses the match `name`. */
async function pick(container: HTMLElement, kind: string, search: string, name: string) {
  fireEvent.click(within(container).getByRole("radio", { name: kind }));
  fireEvent.change(within(container).getByRole("searchbox"), { target: { value: search } });
  fireEvent.click(await within(container).findByRole("radio", { name: new RegExp(`^${name}`, "u") }));
}

/** The decision a row of the tools table shows for a tool. */
async function decisionOf(tool: string): Promise<string> {
  const table = await screen.findByRole("table", { name: "Tools they can call" });
  const row = (await within(table).findByText(tool)).closest("tr")!;
  await waitFor(() => expect(within(row).queryByText("Checking")).toBeNull());
  return row.lastElementChild!.textContent ?? "";
}

describe("access in the console", () => {
  it("grants a team, sees the call allowed, stops the person and sees the next call denied", async () => {
    const { test, router } = await openAccess(`/access/servers/${fixtureId("srv", 1)}`);

    // Grant the support team the Jira search.
    fireEvent.click(await screen.findByRole("button", { name: "Grant access" }));
    const dialog = await screen.findByRole("dialog", { name: "Grant access to Jira" });
    await pick(dialog, "Team", "sup", "Support");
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

    // What may Ben, a member of the team, do? The call is allowed through the team.
    await router.navigate({ to: "/mcp-gateway/access" });
    const lookup = (await screen.findByRole("group", { name: "Person or team" })) as HTMLElement;
    await pick(lookup, "User", "ben", "Ben Builder");
    fireEvent.click(screen.getByRole("button", { name: "Show their access" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Ben Builder" })).toBeDefined();
    expect(await decisionOf("jira__search_issues")).toBe(
      "Allowed: granted to them directly or through a team.",
    );

    // Stop the person: the next call is denied, and the console says why.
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
    expect(test.toasts.map((toast) => toast.title)).toEqual(["Access to Jira granted", "Stopped"]);
  });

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
    await pick(dialog, "Team", "sup", "Support");
    fireEvent.click(within(dialog).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const grants = screen.getByRole("table", { name: "Who has access" });
    await waitFor(() => expect(within(grants).getAllByText("Support")).toHaveLength(2));
    const applied = test.requests.find((request) => request.url.endsWith("/apply-recommended-permissions"));
    expect(applied?.headers.get("if-match")).toBe(`"recommendations:${fixtureId("srv", 1)}-1"`);
  });

  it("switches observe mode off after a confirmation and shows what enforcement would have blocked", async () => {
    const { test } = await openAccess(`/access/servers/${fixtureId("srv", 2)}`);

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

    fireEvent.click(screen.getByRole("switch", { name: "Observe mode" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Enforce the permissions of Confluence?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Enforce" }));

    await waitFor(() => expect(screen.queryByText("Observe mode is on")).toBeNull());
    expect(
      (screen.getByRole("switch", { name: "Observe mode" }) as HTMLButtonElement).getAttribute(
        "aria-checked",
      ),
    ).toBe("false");
    const patch = test.requests.find((request) => request.method === "PATCH");
    expect(patch?.headers.get("if-match")).toBe(`"${fixtureId("srv", 2)}-1"`);
    expect(await patch?.clone().json()).toEqual({
      data: { type: "servers", id: fixtureId("srv", 2), attributes: { observed: false } },
    });
    expect(test.toasts.map((toast) => toast.title)).toEqual(["Confluence enforces its permissions"]);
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

  it("offers observe mode only to approvers and the kill switch only to people who may stop", async () => {
    await openAccess(`/access/servers/${fixtureId("srv", 2)}`, [permissions.manageServers]);

    expect(await screen.findByRole("table", { name: "Who has access" })).toBeDefined();
    expect(screen.getByText("Observed")).toBeDefined();
    expect(screen.queryByRole("switch", { name: "Observe mode" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Stop the server" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });
});

describe("access forms", () => {
  it("drops the chosen grantee when the search changes", async () => {
    const { test } = await openAccess(`/access/servers/${fixtureId("srv", 1)}`);

    fireEvent.click(await screen.findByRole("button", { name: "Grant access" }));
    const dialog = await screen.findByRole("dialog", { name: "Grant access to Jira" });
    await pick(dialog, "Team", "sup", "Support");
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

/** Stops the person of the page with `reason` and waits until the stop shows. */
async function stopPerson(reason: string) {
  fireEvent.click(await screen.findByRole("button", { name: "Stop this person" }));
  const dialog = await screen.findByRole("dialog", { name: "Stop this person?" });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: reason } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));
  expect(await screen.findByRole("button", { name: "Lift the stop" })).toBeDefined();
}

describe("kill switches in the console", () => {
  it("stops a person again after the stop was lifted, as a new request", async () => {
    const { test } = await openAccess(`/access/subjects/user/${fixtureId("usr", 2)}`);

    await stopPerson("Leaked token.");
    fireEvent.click(screen.getByRole("button", { name: "Lift the stop" }));
    const lift = await screen.findByRole("dialog", { name: "Lift this kill switch?" });
    fireEvent.change(within(lift).getByLabelText(/^Why lift it/u), { target: { value: "Rotated." } });
    fireEvent.click(within(lift).getByRole("button", { name: "Lift the stop" }));
    expect(await screen.findByRole("button", { name: "Stop this person" })).toBeDefined();
    await stopPerson("Leaked token.");

    const triggers = test.requests.filter(
      (request) => request.method === "POST" && request.url.endsWith("/kill-switches"),
    );
    expect(triggers).toHaveLength(2);
    expect(triggers[0]!.headers.get("idempotency-key")).not.toBe(triggers[1]!.headers.get("idempotency-key"));
  });

  it("lifts a kill switch only with a reason and keeps it in the history", async () => {
    const { test } = await openAccess("/kill-switches");

    const inEffect = await screen.findByRole("table", { name: "Stopped now" });
    const row = (await within(inEffect).findByText(/^Creates duplicate issues/u)).closest("tr")!;
    expect(await within(row).findByText("jira__create_issue")).toBeDefined();
    fireEvent.click(within(row).getByRole("button", { name: "Lift the stop" }));
    const dialog = await screen.findByRole("dialog", { name: "Lift this kill switch?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lift the stop" }));
    expect(await within(dialog).findByText("Enter a reason.")).toBeDefined();
    fireEvent.change(within(dialog).getByLabelText(/^Why lift it/u), { target: { value: "Fix installed." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lift the stop" }));

    expect(await screen.findByText("Nothing is stopped")).toBeDefined();
    const history = await screen.findByRole("table", { name: "Lifted" });
    expect(await within(history).findByText("Fix installed.")).toBeDefined();
    const release = test.requests.find((request) => request.url.endsWith("/release"));
    expect(await release?.clone().json()).toEqual({ meta: { reason: "Fix installed." } });
  });

  it("forgets the chosen person when the global stop switches scope", async () => {
    const { test } = await openAccess("/kill-switches");

    fireEvent.click(await screen.findByRole("button", { name: "Stop…" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop something now" });
    const person = within(dialog).getByRole("group", { name: "Person or agent" });
    await pick(person, "User", "ben", "Ben Builder");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Server" }));
    fireEvent.click(within(dialog).getByRole("radio", { name: "Person" }));
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leak." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));

    expect(await within(dialog).findByText("Choose what to stop.")).toBeDefined();
    expect(test.requests.filter((request) => request.method === "POST")).toEqual([]);
  });

  it("stops a server from the global stop", async () => {
    await openAccess("/kill-switches");

    fireEvent.click(await screen.findByRole("button", { name: "Stop…" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop something now" });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Server" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));
    expect(await within(dialog).findByText("Choose what to stop.")).toBeDefined();
    fireEvent.click(await within(dialog).findByRole("radio", { name: /^Confluence/u }));
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Vendor incident." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));

    const inEffect = await screen.findByRole("table", { name: "Stopped now" });
    expect(await within(inEffect).findByText("Vendor incident.")).toBeDefined();
    expect(await within(inEffect).findByRole("link", { name: "Confluence" })).toBeDefined();
  });

  it("stops a tool from its server's access and shows it stopped", async () => {
    await openAccess(`/access/servers/${fixtureId("srv", 2)}`);

    const tools = await screen.findByRole("table", { name: "Tools" });
    const row = (await within(tools).findByText("confluence__get_page")).closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Stop" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop confluence__get_page?" });
    fireEvent.change(within(dialog).getByLabelText(/^Reason/u), { target: { value: "Leaks drafts." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop now" }));

    expect(await within(row).findByText("Blocked by kill switch: Leaks drafts.")).toBeDefined();
    expect(within(row).getByRole("button", { name: "Lift the stop" })).toBeDefined();
  });

  it("says when the target is stopped already", async () => {
    await openAccess(`/access/servers/${fixtureId("srv", 1)}`, securityLead);

    const tools = await screen.findByRole("table", { name: "Tools" });
    const row = (await within(tools).findByText("jira__create_issue")).closest("tr")!;
    expect(await within(row).findByText(/^Blocked by kill switch: Creates duplicate/u)).toBeDefined();
    expect(within(row).getByRole("button", { name: "Lift the stop" })).toBeDefined();
  });
});
