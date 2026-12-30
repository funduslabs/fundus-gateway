import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import { expectConsoleRecordingMarks } from "./support/expectConsoleRecordingMarks.ts";
import en from "../src/locales/en/translation.json" with { type: "json" };
import { pickSubject } from "./support/pickSubject.ts";
import { expectAnonymousUsage, expectFlow, expectFlows } from "./support/usageOf.ts";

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

test.describe("the flows of the guided tour", () => {
  const { tour: texts } = en;

  /** Presses a button of the tour's card. */
  async function press(page: Page, name: string): Promise<void> {
    await page.getByRole("region", { name: texts.label }).getByRole("button", { name, exact: true }).click();
  }

  /** Expects the tour's card to show a step. */
  async function expectStep(page: Page, step: "overview" | "approvals" | "stopped"): Promise<void> {
    await expect(
      page.getByRole("region", { name: texts.label }).getByRole("heading", { level: 2 }),
    ).toHaveText(texts.steps[step].title);
  }

  test("report each step from the start to the end", async ({ page }) => {
    await openStory(page, "tour-tour--start-without-rights");
    await expectStart(page);
    await expectFlows(page).toEqual([]);
    await press(page, texts.start.begin);
    await expectStep(page, "overview");
    await press(page, texts.next);
    await press(page, texts.finish);

    await expectFlows(page).toEqual([
      "take_tour flow_started",
      "tour_overview flow_started",
      "tour_overview flow_succeeded",
      "tour_call flow_started",
      "tour_call flow_succeeded",
      "take_tour flow_succeeded",
    ]);
    await expectAnonymousUsage(page);
  });

  /** Expects the first card, which asks what the person wants to see. */
  async function expectStart(page: Page): Promise<void> {
    await expect(page.getByRole("button", { name: texts.start.begin, exact: true })).toBeVisible();
  }

  test("report no focus as a property of its own", async ({ page }) => {
    await openStory(page, "tour-tour--start");
    await page.getByRole("radio", { name: texts.start.focus.compliance.title }).click();
    await press(page, texts.start.begin);

    await expectFlows(page).toEqual(["take_tour flow_started", "tour_pseudonyms flow_started"]);
    await expectAnonymousUsage(page, ["compliance"]);
  });

  test("report nothing after a reload until the person goes on", async ({ page }) => {
    await openStory(page, "tour-tour--stopped");
    await expectStep(page, "stopped");
    await expectFlows(page).toEqual([]);

    await press(page, texts.back);
    await expectStep(page, "approvals");
    await expectFlows(page).toEqual(["tour_approvals flow_started"]);
  });

  test("report where the person left the tour and that they continued it", async ({ page }) => {
    await openStory(page, "tour-tour--approvals");
    await press(page, texts.leave);
    await expectFlows(page).toEqual(["tour_approvals flow_cancelled", "take_tour flow_cancelled"]);

    await page.evaluate(async () =>
      (Reflect.get(window, "consoleStart") as (action: string) => Promise<void>)("start-tour"),
    );
    await press(page, texts.resume.continue);

    await expectFlows(page).toEqual([
      "tour_approvals flow_cancelled",
      "take_tour flow_cancelled",
      "take_tour flow_started",
      "tour_approvals flow_started",
    ]);
  });

  test("report a step only once it is stored", async ({ page }) => {
    await openStory(page, "tour-tour--gateway-down");
    await expect(page.getByText(texts.loadFailed)).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => Reflect.set(window, "gatewayRecovered", true));
    await press(page, texts.retry);
    await expectStep(page, "overview");
    await page.evaluate(() => Reflect.set(window, "gatewayRecovered", false));
    await press(page, texts.next);
    await expect(page.getByRole("alert")).toHaveText(texts.saveFailed);
    await expectFlows(page).toEqual([]);

    await page.evaluate(() => Reflect.set(window, "gatewayRecovered", true));
    await press(page, texts.next);
    await expectFlows(page).toEqual(["tour_overview flow_succeeded", "tour_approvals flow_started"]);
  });

  test("report that a call was made from the browser, each time, but not which", async ({ page }) => {
    const FLOW = "call_tool_in_tour";
    await openStory(page, "tour-tour--call");
    await press(page, texts.steps.call.inBrowser);
    await expectFlow(page, FLOW).toEqual(["flow_started", "flow_succeeded"]);
    await press(page, texts.steps.call.inBrowser);

    await expectFlow(page, FLOW).toEqual([
      "flow_started",
      "flow_succeeded",
      "flow_started",
      "flow_succeeded",
    ]);
    await expectAnonymousUsage(page, ["tickets__get_ticket", "customer-cases", "T-2041", "Holthaus"]);
  });

  test("report that a call from the browser was refused, without the reason", async ({ page }) => {
    await openStory(page, "tour-tour--call-refused");
    await press(page, texts.steps.call.inBrowser);

    await expectFlow(page, "call_tool_in_tour").toEqual(["flow_started", "flow_failed unknown"]);
    await expectAnonymousUsage(page);
  });

  test("report nothing about the call of an own client", async ({ page }) => {
    await openStory(page, "tour-tour--call");
    await expect(page.getByText(texts.steps.call.waiting)).toBeVisible();
    await page.evaluate(() =>
      (Reflect.get(window, "tourGateway") as { receiveClientCall: () => void }).receiveClientCall(),
    );
    await expect(page.getByText(texts.steps.call.arrived)).toBeVisible({ timeout: 10_000 });

    await expectFlows(page).toEqual([]);
  });
});
