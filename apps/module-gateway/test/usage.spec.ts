import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import { expectConsoleRecordingMarks } from "./support/expectConsoleRecordingMarks.ts";
import { pickSubject } from "./support/pickSubject.ts";
import { expectAnonymousUsage, expectFlow } from "./support/usageOf.ts";

/** What the test enters as a reason. */
const REASON = "Leaked token of a colleague.";

/**
 * Moves the console of the open route story to `path` below `/gateway`.
 * @param page The test's page, with a route story open.
 * @param path The path.
 */
async function navigate(page: Page, path: string): Promise<void> {
  await page.evaluate(
    (to) => (Reflect.get(window, "consoleNavigate") as (path: string) => Promise<void>)(to),
    path,
  );
}

/**
 * Opens a story, then a dialog with the button `opener`.
 * @param page The test's page.
 * @param story The story.
 * @param opener The exact name of the button.
 * @returns The dialog, whose marks for recordings were checked.
 */
async function openDialog(page: Page, story: string, opener: string) {
  await openStory(page, story);
  await page.getByRole("button", { name: opener, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expectConsoleRecordingMarks(page);
  return dialog;
}

test.describe("the flow of a kill switch", () => {
  const FLOW = "use_kill_switch";

  test("reports a missing target, a refusal and the success", async ({ page }) => {
    const dialog = await openDialog(page, "routes-kill-switches--kill-switches", "Stop…");
    await expectFlow(page, FLOW).toEqual(["flow_started"]);
    await dialog.getByRole("button", { name: "Stop now" }).click();
    await expect(dialog.getByText("Choose what to stop.")).toBeVisible();

    await dialog.getByRole("radio", { name: "Tool", exact: true }).click();
    await dialog.getByRole("radio", { name: /^jira__create_issue/u }).click();
    await dialog.getByLabel(/^Reason/u).fill(REASON);
    await dialog.getByRole("button", { name: "Stop now" }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expectConsoleRecordingMarks(page);

    await dialog.getByRole("radio", { name: /^jira__get_issue/u }).click();
    await dialog.getByRole("button", { name: "Stop now" }).click();
    await expect(dialog).toHaveCount(0);

    await expectFlow(page, FLOW).toEqual([
      "flow_started",
      "flow_failed validation_failed",
      "flow_failed kill_switch_exists",
      "flow_succeeded",
    ]);
    await expectAnonymousUsage(page, [REASON]);
  });

  test("reports that a person left the stop of one person", async ({ page }) => {
    const dialog = await openDialog(page, "routes-subject-access--subject-access", "Stop this person");
    await dialog.getByRole("button", { name: "Cancel" }).click();

    await expectFlow(page, FLOW).toEqual(["flow_started", "flow_cancelled"]);
    await expectAnonymousUsage(page);
  });
});

test.describe("the flow of a change of access", () => {
  const FLOW = "change_access";

  test("reports a grant: a missing person, a refusal and the success", async ({ page }) => {
    const dialog = await openDialog(page, "routes-server-access--server-access", "Grant access");
    await dialog.getByRole("button", { name: "Grant", exact: true }).click();
    await expect(dialog.getByText("Choose who receives the access.")).toBeVisible();

    await pickSubject(dialog, "Team", "platf", "Platform team");
    await dialog.getByRole("button", { name: "Grant", exact: true }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expectConsoleRecordingMarks(page);

    await pickSubject(dialog, "Team", "sup", "Support");
    await dialog.getByRole("button", { name: "Grant", exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await expectFlow(page, FLOW).toEqual([
      "flow_started",
      "flow_failed validation_failed",
      "flow_failed permission_exists",
      "flow_succeeded",
    ]);
    await expectAnonymousUsage(page, ["Support"]);
  });

  test("reports a revoked grant, and one that was kept", async ({ page }) => {
    await openStory(page, "routes-server-access--server-access");
    const revoke = page
      .getByRole("table", { name: "Who has access" })
      .getByRole("button", { name: "Revoke" });
    const dialog = page.getByRole("alertdialog");
    await revoke.click();
    await expectConsoleRecordingMarks(page);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await revoke.click();
    await dialog.getByRole("button", { name: "Revoke" }).click();
    await expect(dialog).toHaveCount(0);

    await expectFlow(page, FLOW).toEqual([
      "flow_started",
      "flow_cancelled",
      "flow_started",
      "flow_succeeded",
    ]);
    await expectAnonymousUsage(page);
  });

  test("reports a recommendation that is applied", async ({ page }) => {
    const dialog = await openDialog(page, "routes-server-access--server-access", "Apply");
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    await pickSubject(dialog, "Team", "sup", "Support");
    await dialog.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await expectFlow(page, FLOW).toEqual(["flow_started", "flow_failed validation_failed", "flow_succeeded"]);
  });
});

test.describe("the flow of a decision", () => {
  const FLOW = "decide_approval";

  test("reports a missing reason, a dialog that was left and the success", async ({ page }) => {
    const dialog = await openDialog(page, "routes-approval--server-approval", "Reject");
    await dialog.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(dialog.getByText("Enter a reason.")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expectConsoleRecordingMarks(page);
    await dialog.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await expectFlow(page, FLOW).toEqual([
      "flow_started",
      "flow_failed validation_failed",
      "flow_cancelled",
      "flow_started",
      "flow_succeeded",
    ]);
    await expectAnonymousUsage(page);
  });

  test("reports the refusal of a request that was closed meanwhile", async ({ page }) => {
    const dialog = await openDialog(page, "routes-approval--closed-meanwhile", "Approve");
    await dialog.getByLabel(/^Reason/u).fill(REASON);
    await dialog.getByRole("button", { name: "Approve", exact: true }).click();

    await expectFlow(page, FLOW).toEqual(["flow_started", "flow_failed approval_closed"]);
    await expectAnonymousUsage(page, [REASON]);
  });
});

test.describe("the flow of a new virtual server", () => {
  const FLOW = "create_virtual_server";

  test("reports an empty form, a taken name and the success", async ({ page }) => {
    await openStory(page, "routes-new-virtual-server--new-virtual-server");
    const create = page.getByRole("button", { name: "Create virtual server" });
    await create.click();
    await page.getByRole("checkbox", { name: "search_issues" }).click();
    await page.getByLabel(/^Name/u).fill("Support desk");
    await create.click();
    await expect(page.getByText("Another virtual server already uses this URL name.")).toBeVisible();
    await expectConsoleRecordingMarks(page);
    await page.getByLabel(/^URL name/u).fill("second-desk");
    await create.click();
    await expect(page.getByRole("heading", { level: 1, name: "Support desk" })).toBeVisible();

    await expectFlow(page, FLOW).toEqual([
      "flow_started",
      "flow_failed validation_failed",
      expect.stringMatching(/^flow_failed (?!unknown)[a-z_]+$/u),
      "flow_succeeded",
    ]);
    await expectAnonymousUsage(page, ["second-desk"]);
  });

  test("reports that a person left the page", async ({ page }) => {
    await openStory(page, "routes-new-virtual-server--new-virtual-server");
    await expectFlow(page, FLOW).toEqual(["flow_started"]);
    await navigate(page, "/virtual-servers");

    await expectFlow(page, FLOW).toEqual(["flow_started", "flow_cancelled"]);
  });
});

test.describe("the flow of a registration", () => {
  const FLOW = "register_server";

  test("reports an empty form, a refusal and the success", async ({ page }) => {
    await openStory(page, "routes-register-server--register-server");
    const register = page.getByRole("button", { name: "Register and list its tools" });
    await page.getByRole("radio", { name: "Enter the details yourself" }).click();
    await register.click();
    await expect(page.getByText("Enter a name.")).toBeVisible();
    await page.getByLabel(/^Name/u).fill("Orders");
    await page.getByLabel(/^MCP URL/u).fill("https://refused.internal/mcp");
    await register.click();
    await expect(page.getByText(/^The gateway may not call this URL/u)).toBeVisible();
    await page.getByLabel(/^MCP URL/u).fill("https://orders.example.com/mcp");
    await register.click();
    await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();

    await expectFlow(page, FLOW).toEqual([
      "flow_started",
      "flow_failed validation_failed",
      expect.stringMatching(/^flow_failed (?!unknown)[a-z_]+$/u),
      "flow_succeeded",
    ]);
    await expectAnonymousUsage(page, ["Orders", "refused.internal", "orders.example.com"]);
  });

  test("reports that a person left the page", async ({ page }) => {
    await openStory(page, "routes-register-server--register-server");
    await expectFlow(page, FLOW).toEqual(["flow_started"]);
    await navigate(page, "/servers");

    await expectFlow(page, FLOW).toEqual(["flow_started", "flow_cancelled"]);
  });
});

test.describe("the flow of a connection", () => {
  const FLOW = "connect_application";

  test("starts when the browser is sent to the target system", async ({ page }) => {
    await openStory(page, "routes-catalog--without-connections");
    await page.getByRole("link", { name: "Set up Support desk" }).click();
    // An answer without content keeps the browser on the page.
    await page.route("https://auth.example.com/**", (route) => route.fulfill({ status: 204 }));
    const signIn = page.waitForRequest((request) => request.url().startsWith("https://auth.example.com/"));
    await page.getByRole("button", { name: "Connect your Jira account" }).click();
    await signIn;

    await expectFlow(page, FLOW).toEqual(["flow_started"]);
    await expectAnonymousUsage(page);
  });

  test("reports that the gateway refused it", async ({ page }) => {
    await openStory(page, "routes-catalog-virtual-server--connections-unavailable");
    await page.getByRole("button", { name: "Connect your Jira account" }).click();

    await expectFlow(page, FLOW).toEqual(["flow_started", "flow_failed connections_unavailable"]);
  });

  test("ends when the browser comes back with the account connected", async ({ page }) => {
    await openStory(page, "routes-connections--connection-connected");

    await expectFlow(page, FLOW).toEqual(["flow_succeeded"]);
    await expectAnonymousUsage(page);
  });

  for (const [error, step] of [
    ["oauth_authorization_denied", "flow_cancelled"],
    ["oauth_target_unavailable", "flow_failed oauth_target_unavailable"],
    ["ada_admin", "flow_failed unknown"],
  ] as const)
    test(`ends as ${step} when the browser comes back with ${error}`, async ({ page }) => {
      await openStory(page, "routes-catalog--catalog");
      await navigate(page, `/connections?error=${error}`);

      await expectFlow(page, FLOW).toEqual([step]);
      await expectAnonymousUsage(page, ["ada_admin"]);
    });

  test("reports nothing when the connections are opened for something else", async ({ page }) => {
    await openStory(page, "routes-connections--connections");
    await expect(page.getByRole("table", { name: "My connections" }).getByText("Jira")).toBeVisible();

    await expectFlow(page, FLOW).toEqual([]);
  });
});
