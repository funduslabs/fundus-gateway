import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Locator, Page } from "playwright/test";
import { gatewayRequests, toastsOf } from "./support/storyPlatform.ts";

/**
 * The switch of the rule that nobody approves their own server.
 * @param page The test's page, with the settings open.
 * @returns The switch.
 */
function ruleOf(page: Page): Locator {
  return page.getByRole("switch", { name: "Nobody approves their own server" });
}

test.describe("the settings", () => {
  test("switches the second person on after a confirmation and shows who did", async ({ page }) => {
    await openStory(page, "routes-settings--settings");
    await expect(ruleOf(page)).not.toBeChecked();
    await expect(page.getByText("Only one person may approve servers")).toHaveCount(0);

    await ruleOf(page).click();
    const dialog = page.getByRole("alertdialog", { name: "Ask for a second person?" });
    await expect(dialog).toContainText("Requests that are open keep the rule they were opened with.");
    await dialog.getByRole("button", { name: "Ask for a second person" }).click();

    await expect(ruleOf(page)).toBeChecked();
    await expect(dialog).toHaveCount(0);
    expect((await toastsOf(page)).map((toast) => toast.title)).toEqual(["Servers need a second person now"]);
    const rows = page.getByRole("table", { name: "Changes" }).getByRole("row");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(1).getByRole("cell").nth(1)).toHaveText("You");
    await expect(rows.nth(1).getByRole("cell").nth(3)).toHaveText("Off");
    await expect(rows.nth(1).getByRole("cell").nth(4)).toHaveText("On");
    await expect(rows.nth(3).getByRole("cell").nth(1)).toHaveText("Ada Admin");
  });

  test("changes nothing without the confirmation", async ({ page }) => {
    await openStory(page, "routes-settings--settings");

    await ruleOf(page).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();

    await expect(ruleOf(page)).not.toBeChecked();
    expect((await gatewayRequests(page)).filter((request) => request.method === "PATCH")).toEqual([]);
  });

  test("says that the servers of a single approver wait", async ({ page }) => {
    await openStory(page, "routes-settings--one-approver");

    await expect(page.getByText("Only one person may approve servers")).toBeVisible();
    await expect(page.getByText(/^Their own servers and changes wait/u)).toBeVisible();
  });

  test("shows an auditor the rule and its changes, without the switch", async ({ page }) => {
    await openStory(page, "routes-settings--auditor");

    await expect(page.getByText("Off: people may approve their own servers")).toBeVisible();
    await expect(page.getByRole("table", { name: "Changes" }).getByRole("row")).toHaveCount(3);
    await expect(page.getByRole("switch")).toHaveCount(0);
  });
});

test.describe("a second person for server approvals", () => {
  test("lets an approver's registration wait for someone else", async ({ page }) => {
    await openStory(page, "routes-register-server--registrant-needs-second-person");

    await page.getByRole("radio", { name: "Example Corp: Service desk" }).click();
    await page.getByLabel(/^Site name/u).fill("acme");
    await page.getByRole("button", { name: "Register and list its tools" }).click();

    await expect(page.getByText(/^Your organisation asks for a second person/u)).toBeVisible();
    await expect(page.getByRole("link", { name: "Review and decide" })).toHaveCount(0);
  });

  test("tells the author of a server that another approver decides", async ({ page }) => {
    await openStory(page, "routes-approval--own-server");

    await expect(page.getByText("Another approver decides")).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0);
  });

  test("links the changes of the settings from the audit log", async ({ page }) => {
    await openStory(page, "routes-audit--audit");

    await expect(page.getByRole("link", { name: "Changes of the settings" })).toHaveAttribute(
      "href",
      "/mcp-gateway/settings",
    );
  });
});
