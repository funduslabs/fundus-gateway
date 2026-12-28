import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import { expectToasts, gatewayRequests } from "./support/storyPlatform.ts";

test("a person revokes one of their connections after a confirmation", async ({ page }) => {
  await openStory(page, "routes-connections--connections");

  const table = page.getByRole("table", { name: "My connections" });
  const jira = table.getByRole("row").filter({ hasText: "Jira" });
  await expect(jira.getByText("Active")).toBeVisible();
  const confluence = table.getByRole("row").filter({ hasText: "Confluence" });
  await expect(confluence.getByRole("button", { name: "Connect again" })).toBeVisible();
  await expect(confluence.getByText("Not used yet")).toBeVisible();

  await jira.getByRole("button", { name: "Revoke" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog.getByText("Revoke your connection to Jira?")).toBeVisible();
  await dialog.getByRole("button", { name: "Revoke connection" }).click();

  await expect(dialog).toHaveCount(0);
  await expect(table.getByText("Jira")).toHaveCount(0);
  await expectToasts(page).toEqual([{ title: "Connection to Jira revoked", tone: "success" }]);
  expect((await gatewayRequests(page)).some((request) => request.method === "DELETE")).toBe(true);
});

test("a target system that refuses the gateway names the administrator's step", async ({ page }) => {
  await openStory(page, "pages-my-connections--target-rejected");

  await page.getByRole("button", { name: "Connect account" }).click();

  await expect(page.getByRole("alert")).toContainText(
    "An administrator has to configure an OAuth client registered at the target system for this server.",
  );
});

test("a connection whose server does not list its tools says so instead of reporting success", async ({
  page,
}) => {
  await openStory(page, "routes-connections--connection-without-discovery");

  await expect(page.getByText("Account connected, but the server did not list its tools")).toBeVisible();
  await expect(page.getByText("(upstream_rpc_error)", { exact: false })).toBeVisible();
  await expect(page.getByText("Account connected", { exact: true })).toHaveCount(0);
});
