import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import { fixtureId } from "./fixtures/services/fixtureId.ts";
import { decisionOf } from "./support/decisionOf.ts";
import { pickSubject } from "./support/pickSubject.ts";
import { gatewayRequests, toastsOf } from "./support/storyPlatform.ts";

/** What the console says for a call granted to the person or one of their teams. */
const ALLOWED = "Allowed: granted to them directly or through a team.";

/**
 * Stops the person of the open page with `reason` and waits until the stop shows.
 * @param page The test's page, with a person's access open.
 * @param reason Why the person is stopped.
 */
async function stopPerson(page: Page, reason: string) {
  await page.getByRole("button", { name: "Stop this person" }).click();
  const dialog = page.getByRole("dialog", { name: "Stop this person?" });
  await dialog.getByLabel(/^Reason/u).fill(reason);
  await dialog.getByRole("button", { name: "Stop now" }).click();
  await expect(page.getByRole("button", { name: "Lift the stop" })).toBeVisible();
}

test.describe("access in the console", () => {
  test("grants a team, sees the call allowed, stops the person and sees the next call denied", async ({
    page,
  }) => {
    await openStory(page, "routes-server-access--server-access");

    await page.getByRole("button", { name: "Grant access" }).click();
    const grant = page.getByRole("dialog", { name: "Grant access to Jira" });
    await pickSubject(grant, "Team", "sup", "Support");
    await grant.getByRole("radio", { name: "jira__search_issues" }).click();
    await grant.getByRole("button", { name: "Grant", exact: true }).click();
    await expect(grant).toHaveCount(0);
    await expect(page.getByRole("table", { name: "Who has access" }).getByText("Support")).toBeVisible();
    const granted = (await gatewayRequests(page)).find((request) => request.method === "POST");
    expect(granted?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/u);
    expect(granted?.body).toEqual({
      data: {
        type: "permissions",
        attributes: {
          access: "tools",
          subject: { type: "team", id: fixtureId("tea", 2), shouldIncludeSubteams: false },
        },
        relationships: { tool: { data: { type: "tools", id: fixtureId("tol", 1) } } },
      },
    });

    // What may Ben, a member of the team, do? The call is allowed through the team.
    await page.getByRole("navigation", { name: "Access" }).getByRole("link", { name: "Access" }).click();
    const lookup = page.getByRole("group", { name: "Person or team" });
    await pickSubject(lookup, "User", "ben", "Ben Builder");
    await page.getByRole("button", { name: "Show their access" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ben Builder" })).toBeVisible();
    expect(await decisionOf(page, "jira__search_issues")).toBe(ALLOWED);

    // Stopping the person denies the next call, and the console says why.
    await page.getByRole("button", { name: "Stop this person" }).click();
    const stop = page.getByRole("dialog", { name: "Stop this person?" });
    await stop.getByRole("button", { name: "Stop now" }).click();
    await expect(stop.getByText("Enter a reason.")).toBeVisible();
    await stop.getByLabel(/^Reason/u).fill("Leaked token.");
    await stop.getByRole("button", { name: "Stop now" }).click();
    await expect(stop).toHaveCount(0);
    await expect
      .poll(() => decisionOf(page, "jira__search_issues"))
      .toBe("Blocked by kill switch: Leaked token.");
    await expect(page.getByRole("button", { name: "Lift the stop" })).toBeVisible();
    const trigger = (await gatewayRequests(page)).find(
      (request) => request.method === "POST" && request.url.endsWith("/kill-switches"),
    );
    expect(trigger?.body).toEqual({
      data: {
        type: "kill-switches",
        attributes: {
          scope: "person",
          reason: "Leaked token.",
          person: { type: "user", id: fixtureId("usr", 2) },
        },
      },
    });
    expect((await toastsOf(page)).map((toast) => toast.title)).toEqual(["Access to Jira granted", "Stopped"]);
  });

  test("revokes a grant after a confirmation", async ({ page }) => {
    await openStory(page, "routes-server-access--server-access");

    const grants = page.getByRole("table", { name: "Who has access" });
    await grants
      .getByRole("row")
      .filter({ hasText: "Platform team" })
      .getByRole("button", { name: "Revoke" })
      .click();
    const dialog = page.getByRole("alertdialog", { name: "Revoke this access?" });
    await expect(dialog).toContainText("Platform team loses Tools of the whole server.");
    await dialog.getByRole("button", { name: "Revoke" }).click();

    await expect(grants.getByText("Nobody has access yet. Grant a team access to its tools.")).toBeVisible();
    const revoke = (await gatewayRequests(page)).find((request) => request.method === "DELETE");
    expect(revoke?.headers["if-match"]).toBe(`"${fixtureId("pgr", 1)}-1"`);
  });

  test("drops the chosen grantee when the search changes", async ({ page }) => {
    await openStory(page, "routes-server-access--server-access");

    await page.getByRole("button", { name: "Grant access" }).click();
    const dialog = page.getByRole("dialog", { name: "Grant access to Jira" });
    await pickSubject(dialog, "Team", "sup", "Support");
    await dialog.getByRole("searchbox").fill("platf");
    await dialog.getByRole("button", { name: "Grant", exact: true }).click();

    await expect(dialog.getByText("Choose who receives the access.")).toBeVisible();
    expect((await gatewayRequests(page)).filter((request) => request.method === "POST")).toEqual([]);
  });
});

test.describe("a person's access in the console", () => {
  test("explains every decision in one sentence", async ({ page }) => {
    await openStory(page, "routes-subject-access--subject-access");

    // A grant on the tool itself.
    expect(await decisionOf(page, "confluence__get_page")).toBe(ALLOWED);
    // No grant, but Confluence is observed.
    expect(await decisionOf(page, "confluence__search_pages")).toMatch(
      /^No permission, but the server is in observe mode/u,
    );
    // No grant on an enforced server.
    expect(await decisionOf(page, "jira__search_issues")).toMatch(/^No permission: neither they nor a team/u);
    // A stopped tool, with the kill switch's reason.
    expect(await decisionOf(page, "jira__create_issue")).toBe(
      "Blocked by kill switch: Creates duplicate issues; stopped until the vendor ships the fix.",
    );
    // The direct grants, linked to their server's access.
    const grants = page.getByRole("table", { name: "Grants they hold directly" });
    await expect(grants.getByRole("link", { name: "Confluence" })).toBeVisible();
  });

  test("takes an id where the session may not read the directory", async ({ page }) => {
    await openStory(page, "routes-access--without-directory");

    const lookup = page.getByRole("group", { name: "Person or team" });
    await expect(lookup.getByLabel(/^User id/u)).toBeVisible();
    await expect(lookup.getByRole("searchbox")).toHaveCount(0);
    await lookup.getByLabel(/^User id/u).fill("ben");
    await expect(lookup.getByText(/^Enter an id of the platform's directory/u)).toBeVisible();
    await page.getByRole("button", { name: "Show their access" }).click();
    await expect(page.getByText("Choose a person or team.")).toBeVisible();

    await lookup.getByLabel(/^User id/u).fill(fixtureId("usr", 2));
    await page.getByRole("button", { name: "Show their access" }).click();
    await expect(page.getByRole("heading", { level: 1, name: `User ${fixtureId("usr", 2)}` })).toBeVisible();
  });
});

test.describe("a server's access in the console", () => {
  test("applies a template's recommended permission to a team", async ({ page }) => {
    await openStory(page, "routes-server-access--server-access");

    await expect(page.getByText("Search and read issues: for the teams that work with Jira.")).toBeVisible();
    await expect(
      page.getByText("The server does not list list_projects; nothing is granted for them."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Apply the recommendation" });
    await pickSubject(dialog, "Team", "sup", "Support");
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await expect(page.getByRole("table", { name: "Who has access" }).getByText("Support")).toHaveCount(2);
    const applied = (await gatewayRequests(page)).find((request) =>
      request.url.endsWith("/apply-recommended-permissions"),
    );
    expect(applied?.headers["if-match"]).toBe(`"recommendations:${fixtureId("srv", 1)}-1"`);
  });

  test("offers observe mode only to approvers and the kill switch only to people who may stop", async ({
    page,
  }) => {
    await openStory(page, "routes-server-access--observed-for-manager");

    await expect(page.getByRole("table", { name: "Who has access" })).toBeVisible();
    await expect(page.getByText("Observed", { exact: true })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Observe mode" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Stop the server" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  });
});

test.describe("observe mode in the console", () => {
  test("switches observe mode off after a confirmation and shows what enforcement would have blocked", async ({
    page,
  }) => {
    await openStory(page, "routes-server-access--observed");

    await expect(page.getByText("Observe mode is on")).toBeVisible();
    await expect(
      page.getByText("Enforcement would have blocked 37 calls of 5 people on 2 tools in the last 7 days."),
    ).toBeVisible();
    const href = await page
      .getByRole("link", { name: "Open the audit records" })
      .first()
      .getAttribute("href");
    const records = new URL(href ?? "", "http://console.test");
    expect(records.pathname).toBe("/mcp-gateway/audit");
    expect(records.searchParams.get("decision")).toBe("observed");
    expect(records.searchParams.get("tool")).toBe(fixtureId("tol", 4));

    await page.getByRole("switch", { name: "Observe mode" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Enforce the permissions of Confluence?" });
    await dialog.getByRole("button", { name: "Enforce" }).click();

    await expect(page.getByText("Observe mode is on")).toHaveCount(0);
    await expect(page.getByRole("switch", { name: "Observe mode" })).toHaveAttribute("aria-checked", "false");
    const patch = (await gatewayRequests(page)).find((request) => request.method === "PATCH");
    expect(patch?.headers["if-match"]).toBe(`"${fixtureId("srv", 2)}-1"`);
    expect(patch?.body).toEqual({
      data: { type: "servers", id: fixtureId("srv", 2), attributes: { isObserved: false } },
    });
    expect((await toastsOf(page)).map((toast) => toast.title)).toEqual([
      "Confluence enforces its permissions",
    ]);
  });

  test("gives the focus back to the observe-mode switch when the confirmation closes", async ({ page }) => {
    await openStory(page, "routes-server-access--observed");

    await page.getByRole("switch", { name: "Observe mode" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();

    await expect(page.getByRole("switch", { name: "Observe mode" })).toBeFocused();
  });

  test("summarises the would-be denials of the tenant for auditors", async ({ page }) => {
    await openStory(page, "routes-access--auditor");

    await expect(
      page.getByText("Enforcement would have blocked 37 calls of 5 people on 2 tools in the last 7 days."),
    ).toBeVisible();
    const table = page.getByRole("table", { name: "Would-be denials per tool" });
    await expect(table.getByText("search_pages")).toBeVisible();
    await expect(page.getByRole("group", { name: "Person or team" })).toHaveCount(0);
  });

  test("leaves the would-be denials out for people who may not read the audit log", async ({ page }) => {
    await openStory(page, "routes-access--without-directory");

    await expect(page.getByRole("table", { name: "Who has access to which server" })).toBeVisible();
    await expect(page.getByText("What enforcement would have blocked")).toHaveCount(0);
  });
});

test.describe("kill switches in the console", () => {
  test("stops a person again after the stop was lifted, as a new request", async ({ page }) => {
    await openStory(page, "routes-subject-access--subject-access");

    await stopPerson(page, "Leaked token.");
    await page.getByRole("button", { name: "Lift the stop" }).click();
    const lift = page.getByRole("dialog", { name: "Lift this kill switch?" });
    await lift.getByLabel(/^Why lift it/u).fill("Rotated.");
    await lift.getByRole("button", { name: "Lift the stop" }).click();
    await expect(page.getByRole("button", { name: "Stop this person" })).toBeVisible();
    // A lifted kill switch no longer decides.
    await expect.poll(() => decisionOf(page, "confluence__get_page")).toBe(ALLOWED);
    await stopPerson(page, "Leaked token.");

    const triggers = (await gatewayRequests(page)).filter(
      (request) => request.method === "POST" && request.url.endsWith("/kill-switches"),
    );
    expect(triggers).toHaveLength(2);
    expect(triggers[0]?.headers["idempotency-key"]).not.toBe(triggers[1]?.headers["idempotency-key"]);
  });

  test("says when the target is stopped already", async ({ page }) => {
    await openStory(page, "routes-server-access--server-access");

    const row = page
      .getByRole("table", { name: "Tools" })
      .getByRole("row")
      .filter({ hasText: "jira__create_issue" });
    await expect(row.getByText(/^Blocked by kill switch: Creates duplicate/u)).toBeVisible();
    await expect(row.getByRole("button", { name: "Lift the stop" })).toBeVisible();
  });

  test("lifts a kill switch only with a reason and keeps it in the history", async ({ page }) => {
    await openStory(page, "routes-kill-switches--kill-switches");

    const row = page
      .getByRole("table", { name: "Stopped now" })
      .getByRole("row")
      .filter({ hasText: /Creates duplicate issues/u });
    await expect(row.getByText("jira__create_issue")).toBeVisible();
    await row.getByRole("button", { name: "Lift the stop" }).click();
    const dialog = page.getByRole("dialog", { name: "Lift this kill switch?" });
    await dialog.getByRole("button", { name: "Lift the stop" }).click();
    await expect(dialog.getByText("Enter a reason.")).toBeVisible();
    await dialog.getByLabel(/^Why lift it/u).fill("Fix installed.");
    await dialog.getByRole("button", { name: "Lift the stop" }).click();

    await expect(page.getByText("Nothing is stopped")).toBeVisible();
    await expect(page.getByRole("table", { name: "Lifted" }).getByText("Fix installed.")).toBeVisible();
    const release = (await gatewayRequests(page)).find((request) => request.url.endsWith("/release"));
    expect(release?.body).toEqual({ meta: { reason: "Fix installed." } });
  });

  test("forgets the chosen person when the global stop switches scope", async ({ page }) => {
    await openStory(page, "routes-kill-switches--kill-switches");

    await page.getByRole("button", { name: "Stop…" }).click();
    const dialog = page.getByRole("dialog", { name: "Stop something now" });
    await pickSubject(dialog.getByRole("group", { name: "Person or agent" }), "User", "ben", "Ben Builder");
    await dialog.getByRole("radio", { name: "Server", exact: true }).click();
    await dialog.getByRole("radio", { name: "Person", exact: true }).click();
    await dialog.getByLabel(/^Reason/u).fill("Leak.");
    await dialog.getByRole("button", { name: "Stop now" }).click();

    await expect(dialog.getByText("Choose what to stop.")).toBeVisible();
    expect((await gatewayRequests(page)).filter((request) => request.method === "POST")).toEqual([]);
  });

  test("stops a server from the global stop, which blocks its tools", async ({ page }) => {
    await openStory(page, "routes-kill-switches--kill-switches");

    await page.getByRole("button", { name: "Stop…" }).click();
    const dialog = page.getByRole("dialog", { name: "Stop something now" });
    await dialog.getByRole("radio", { name: "Server", exact: true }).click();
    await dialog.getByRole("button", { name: "Stop now" }).click();
    await expect(dialog.getByText("Choose what to stop.")).toBeVisible();
    await dialog.getByRole("radio", { name: /^Confluence/u }).click();
    await dialog.getByLabel(/^Reason/u).fill("Vendor incident.");
    await dialog.getByRole("button", { name: "Stop now" }).click();

    const inEffect = page.getByRole("table", { name: "Stopped now" });
    await expect(inEffect.getByText("Vendor incident.")).toBeVisible();
    await inEffect.getByRole("link", { name: "Confluence" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Confluence" })).toBeVisible();
    await expect(page.getByText("Blocked by kill switch: Vendor incident.")).toBeVisible();
  });

  test("stops a tool from its server's access and shows it stopped", async ({ page }) => {
    await openStory(page, "routes-server-access--observed");

    const row = page
      .getByRole("table", { name: "Tools" })
      .getByRole("row")
      .filter({ hasText: "confluence__get_page" });
    await row.getByRole("button", { name: "Stop", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Stop confluence__get_page?" });
    await dialog.getByLabel(/^Reason/u).fill("Leaks drafts.");
    await dialog.getByRole("button", { name: "Stop now" }).click();

    await expect(row.getByText("Blocked by kill switch: Leaks drafts.")).toBeVisible();
    await expect(row.getByRole("button", { name: "Lift the stop" })).toBeVisible();
  });
});
