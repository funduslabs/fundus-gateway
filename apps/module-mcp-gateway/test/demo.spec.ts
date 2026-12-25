import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import type { IRecordedRequest } from "./fixtures/interfaces/IRecordedRequest.ts";
import { gatewayRequests, toastsOf } from "./support/storyPlatform.ts";

/**
 * Expects the shared explanation of a feature that is off, with the way to talk to us.
 * @param page The test's page.
 * @param feature The feature as the gateway declares it.
 */
async function expectOff(page: Page, feature: string): Promise<void> {
  await expect(page.getByText(feature).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Talk to us" })).toHaveAttribute(
    "href",
    "https://example.com/contact",
  );
}

/**
 * What the open story reported about "Talk to us".
 * @param page The test's page.
 * @returns The attributes of each report.
 */
async function contactRequests(page: Page): Promise<unknown[]> {
  const requests = await page.evaluate(
    () => (Reflect.get(window, "apiRequests") as IRecordedRequest[] | undefined) ?? [],
  );
  return requests
    .filter(({ url }) => new URL(url).pathname === "/api/platform/v1/organization/demo-contact-requests")
    .map(({ body }) => (body as { data: { attributes: unknown } }).data.attributes);
}

test("outside a demo the buttons are there and nothing is explained", async ({ page }) => {
  await openStory(page, "routes-servers--servers");
  await expect(page.getByRole("link", { name: "Register server" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Talk to us" })).toHaveCount(0);

  await openStory(page, "routes-catalog-virtual-server--connections-unavailable");
  await expect(page.getByRole("button", { name: /^Connect/u }).first()).toBeVisible();
});

test.describe("in a demo", () => {
  test("the servers are listed, and an explanation stands in place of registering one", async ({ page }) => {
    await openStory(page, "routes-servers--in-demo");

    await expect(page.getByRole("link", { name: "Jira" })).toBeVisible();
    await expectOff(page, "Connect own MCP servers");
    await expect(page.getByRole("link", { name: "Register server" })).toHaveCount(0);
  });

  test("the platform learns at which feature somebody opened the contact", async ({ page }) => {
    await page.context().route("https://example.com/**", (route) => route.fulfill({ body: "Contact" }));
    await openStory(page, "routes-servers--in-demo");
    await page.getByRole("link", { name: "Talk to us" }).click();

    await expect.poll(() => contactRequests(page)).toEqual([{ feature: "mcp-gateway.connect_servers" }]);
  });

  test("the page for a new server explains itself when it is opened directly", async ({ page }) => {
    await openStory(page, "routes-register-server--in-demo");

    await expect(page.getByRole("heading", { level: 1, name: "Register a server" })).toBeVisible();
    await expectOff(page, "Connect own MCP servers");
    await expect(page.getByRole("radio")).toHaveCount(0);
  });

  test("the explanation is there in German, without a link when the installation names no address", async ({
    page,
  }) => {
    await openStory(page, "routes-register-server--in-demo-in-german");

    await expect(page.getByText("Eigene MCP-Server verbinden").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Sprechen Sie mit uns" })).toHaveCount(0);
  });

  test("a server's secret can be removed, not chosen", async ({ page }) => {
    await openStory(page, "routes-server--with-platform-secret-in-demo");
    await page.getByRole("tab", { name: "Credentials" }).click();

    await expectOff(page, "Connect own MCP servers");
    await expect(page.getByRole("button", { name: "Save", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Remove" }).click();
    await expect.poll(async () => (await toastsOf(page)).length).toBe(1);
    const changes = (await gatewayRequests(page)).filter((request) => request.method === "PATCH");
    expect(
      changes.map((request) => (request.body as { data: { attributes: unknown } }).data.attributes),
    ).toEqual([{ reference: null }]);
  });

  test("the OAuth client of a server is shown, not changed", async ({ page }) => {
    await openStory(page, "routes-server--with-o-auth-client-in-demo");
    await page.getByRole("tab", { name: "Credentials" }).click();

    await expect(page.getByText("fundus-gateway")).toBeVisible();
    await expectOff(page, "Connect own MCP servers");
    await expect(page.getByLabel(/^Client ID/u)).toHaveCount(0);
  });

  test("connections stay and can be revoked, and no account is connected", async ({ page }) => {
    await openStory(page, "routes-connections--in-demo");

    const table = page.getByRole("table", { name: "My connections" });
    await expect(table.getByRole("row").filter({ hasText: "Jira" }).getByText("Active")).toBeVisible();
    await expect(table.getByRole("button", { name: "Revoke" }).first()).toBeVisible();
    // Once, although the page was opened for a server and a connection is broken.
    await expectOff(page, "Connect own accounts");
    await expect(page.getByRole("button", { name: /^Connect/u })).toHaveCount(0);
  });

  test("the catalog explains why no account is connected", async ({ page }) => {
    await openStory(page, "routes-catalog-virtual-server--in-demo");

    await expectOff(page, "Connect own accounts");
    await expect(page.getByRole("button", { name: /^Connect/u })).toHaveCount(0);
  });
});

test("while the demo mode is unknown the form is there, and the service's refusal says to try again", async ({
  page,
}) => {
  await openStory(page, "routes-register-server--demo-mode-unknown");

  await page.getByRole("radio", { name: "Example Corp: Service desk" }).click();
  await page.getByLabel(/^Site name/u).fill("acme");
  await page.getByRole("button", { name: "Register and list its tools" }).click();

  await expect(page.getByRole("alert")).toContainText("Nothing was changed; try again in a moment.");
});
