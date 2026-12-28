import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import { fixtureId } from "./fixtures/services/fixtureId.ts";
import { expectSettledAccessible } from "./support/expectSettledAccessible.ts";
import { gatewayRequests } from "./support/storyPlatform.ts";

/**
 * Opens a story of a server's page at its credentials.
 * @param page The test's page.
 * @param story The story.
 */
async function openCredentials(page: Page, story: string): Promise<void> {
  await openStory(page, story);
  await page.getByRole("tab", { name: "Credentials" }).click();
}

/**
 * The attributes of the changes the open story sent to the gateway so far.
 * @param page The test's page.
 * @returns The attributes of each change, in order.
 */
async function sentChanges(page: Page): Promise<unknown[]> {
  return (await gatewayRequests(page))
    .filter((request) => request.method === "PATCH")
    .map((request) => (request.body as { data: { attributes: unknown } }).data.attributes);
}

test.describe("the pre-registered OAuth client of a server", () => {
  test("is entered with a new secret named after the server, whose value never reaches the gateway", async ({
    page,
  }) => {
    await openCredentials(page, "routes-server--waiting-for-account");
    await expect(page.getByText("None entered: the gateway registers itself")).toBeVisible();
    await expect(page.getByLabel("Redirect URI", { exact: true })).toHaveValue(
      /\/connection-authorizations\/callback\//u,
    );
    await expect(page.getByRole("button", { name: "Remove the client" })).toHaveCount(0);

    await page.getByRole("button", { name: /Choose Secret$/u }).click();
    await page.getByRole("option", { name: "mcp" }).click();
    await page.getByRole("option", { name: "Create new secret here" }).click();
    await expect(page.getByLabel(/^Name/u)).toHaveValue("WIKI_CLIENT_SECRET");
    await page.getByLabel(/^Value/u).fill("not-a-real-secret");
    await page.getByRole("button", { name: "Create Secret" }).click();
    await page.getByLabel(/^Client ID/u).fill(" fundus-gateway ");
    await page.getByLabel(/^Issuer/u).fill("https://login.example.com");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByRole("button", { name: "Remove the client" })).toBeVisible();
    await expect(page.getByRole("link", { name: /WIKI_CLIENT_SECRET/u }).first()).toBeVisible();
    expect(await sentChanges(page)).toEqual([
      {
        oauth: {
          clientId: "fundus-gateway",
          tokenEndpointAuthMethod: "client_secret_basic",
          clientSecretReference: "secret://mcp/WIKI_CLIENT_SECRET",
          issuer: "https://login.example.com",
        },
      },
    ]);
    expect(JSON.stringify(await gatewayRequests(page))).not.toContain("not-a-real-secret");
  });

  test("is not sent without its ID, its secret and the issuer the secret goes to", async ({ page }) => {
    await openCredentials(page, "routes-server--waiting-for-account");
    const save = page.getByRole("button", { name: "Save", exact: true });

    await save.click();
    await expect(page.getByText(/^Enter the client ID the provider gave you/u)).toBeVisible();
    await expect(page.getByText("Choose the secret that holds the client secret.")).toBeVisible();
    await expect(page.getByText(/^Enter the issuer as a URL/u)).toBeVisible();
    expect(await sentChanges(page)).toEqual([]);

    await page.getByRole("radio", { name: /^No secret/u }).click();
    await page.getByLabel(/^Client ID/u).fill("public-client");
    await save.click();
    await expect(page.getByRole("button", { name: "Remove the client" })).toBeVisible();
    expect(await sentChanges(page)).toEqual([
      { oauth: { clientId: "public-client", tokenEndpointAuthMethod: "none" } },
    ]);
  });

  test("is changed without losing the scopes, and says what becomes of people's connections", async ({
    page,
  }) => {
    await openCredentials(page, "routes-server--with-o-auth-client");
    await expect(page.getByText("A change interrupts people's connections")).toBeVisible();

    await page.getByLabel(/^Client ID/u).fill("fundus-gateway-2");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByRole("definition").getByText("fundus-gateway-2")).toBeVisible();
    expect(await sentChanges(page)).toEqual([
      {
        oauth: {
          clientId: "fundus-gateway-2",
          tokenEndpointAuthMethod: "client_secret_post",
          clientSecretReference: "secret://mcp/JIRA_TOKEN",
          issuer: "https://login.example.com",
          scopes: ["wiki.read"],
        },
      },
    ]);
  });

  test("is removed after a confirmation, keeping the issuer and the scopes", async ({ page }) => {
    await openCredentials(page, "routes-server--with-o-auth-client");

    await page.getByRole("button", { name: "Remove the client" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Remove the OAuth client?" });
    await expect(dialog).toContainText("everyone has to connect again");
    await dialog.getByRole("button", { name: "Keep the client" }).click();
    // Until it is gone, the only reachable button "Remove the client" is its own.
    await expect(dialog).toHaveCount(0);
    expect(await sentChanges(page)).toEqual([]);

    await page.getByRole("button", { name: "Remove the client" }).click();
    await dialog.getByRole("button", { name: "Remove the client" }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("None entered: the gateway registers itself")).toBeVisible();
    expect(await sentChanges(page)).toEqual([
      { oauth: { issuer: "https://login.example.com", scopes: ["wiki.read"] } },
    ]);
  });

  test("sets, changes and clears the scopes, keeping the other settings", async ({ page }) => {
    await openCredentials(page, "routes-server--with-o-auth-client-without-scopes");
    const scopes = page.getByLabel(/^Scopes/u);
    const save = page.getByRole("button", { name: "Save", exact: true });
    const kept = {
      clientId: "fundus-gateway",
      tokenEndpointAuthMethod: "client_secret_post",
      clientSecretReference: "secret://mcp/JIRA_TOKEN",
      issuer: "https://login.example.com",
    };
    await expect(scopes).toHaveValue("");

    await scopes.fill(" wiki.read ");
    await save.click();
    await expect(page.getByRole("definition").getByText("wiki.read", { exact: true })).toBeVisible();
    await scopes.fill("wiki.read  wiki.write");
    await save.click();
    await expect(page.getByRole("definition").getByText("wiki.read wiki.write")).toBeVisible();
    await scopes.fill("");
    await save.click();
    await expect(page.getByRole("term").filter({ hasText: "Scopes" })).toHaveCount(0);

    expect(await sentChanges(page)).toEqual([
      { oauth: { ...kept, scopes: ["wiki.read"] } },
      { oauth: { ...kept, scopes: ["wiki.read", "wiki.write"] } },
      { oauth: kept },
    ]);
  });

  test("does not send scopes the gateway would refuse", async ({ page }) => {
    await openCredentials(page, "routes-server--with-o-auth-client");
    await expect(page.getByLabel(/^Scopes/u)).toHaveValue("wiki.read");

    await page.getByLabel(/^Scopes/u).fill('wiki.read "wiki.write"');
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByText(/^Enter at most 50 scopes/u)).toBeVisible();
    expect(await sentChanges(page)).toEqual([]);
  });

  test("says what to do when the session may not use the chosen secret", async ({ page }) => {
    await openCredentials(page, "routes-server--waiting-for-account");
    await page.getByLabel(/^Client ID/u).fill("fundus-gateway");
    await page.getByLabel(/^Issuer/u).fill("https://login.example.com");
    await page.getByRole("button", { name: /Choose Secret$/u }).click();
    await page.getByRole("option", { name: "finance" }).click();
    await page.getByRole("option", { name: "LEDGER_TOKEN" }).click();

    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByRole("alert")).toContainText("You may see this secret but not use it");
    await expect(page.getByLabel(/^Client ID/u)).toHaveValue("fundus-gateway");
  });

  test("stays as somebody else changed it meanwhile, and says so", async ({ page }) => {
    await openCredentials(page, "routes-server--with-o-auth-client");
    await expect(page.getByLabel(/^Client ID/u)).toHaveValue("fundus-gateway");
    await page.evaluate(
      async (path) => {
        const { headers } = await fetch(path);
        const attributes = { oauth: { clientId: "their-client", tokenEndpointAuthMethod: "none" } };
        await fetch(path, {
          method: "PATCH",
          headers: { "content-type": "application/vnd.api+json", "if-match": headers.get("etag") ?? "" },
          body: JSON.stringify({ data: { type: "server-credentials", attributes } }),
        });
      },
      `/api/gateway/v1/servers/${fixtureId("srv", 5)}/credentials`,
    );

    await page.getByLabel(/^Client ID/u).fill("my-client");
    await page.getByRole("button", { name: "Save", exact: true }).click();

    await expect(page.getByRole("alert")).toContainText("Someone else changed the configuration");
    await expect(page.getByLabel(/^Client ID/u)).toHaveValue("their-client");
  });

  test("is shown accessibly", async ({ page }) => {
    await openCredentials(page, "routes-server--with-o-auth-client");
    await expect(page.getByRole("link", { name: /JIRA_TOKEN/u }).first()).toBeVisible();
    await expectSettledAccessible(page);
  });
});
