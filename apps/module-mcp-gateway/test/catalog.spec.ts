import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";

/**
 * Records what the console writes to the clipboard in `window.copied`.
 * @param page The test's page, with a story open.
 */
async function recordClipboard(page: Page): Promise<void> {
  await page.evaluate(() => {
    const copied: string[] = [];
    Reflect.set(window, "copied", copied);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => void copied.push(text) },
    });
  });
}

test.describe("the catalog in the console", () => {
  test("lets a person without administrative rights find a tool and start connecting their account", async ({
    page,
  }) => {
    await openStory(page, "routes-catalog--without-connections");
    expect(
      await page.evaluate(() =>
        (
          Reflect.get(window, "storyPlatform") as { platform: { permissions: Set<string> } }
        ).platform.permissions.has("mcp-gateway.manage_servers"),
      ),
    ).toBe(false);

    // Only what the person can use: Engineering offers them nothing usable.
    const table = page.getByRole("table", { name: "Catalog" });
    await expect(table.getByText("Support desk")).toBeVisible();
    await expect(table.getByText("Engineering")).toHaveCount(0);

    await page.getByRole("searchbox", { name: "Search the catalog" }).fill("JQL");
    await expect(table.getByText("search_issues")).toBeVisible();
    await expect(table.getByText(/get_issue/u)).toHaveCount(0);
    // Each server to connect is named once.
    await expect(table.getByText("Connect your account: Jira")).toHaveCount(1);
    await table.getByRole("link", { name: "Set up Support desk" }).click();

    // On Support desk's page the usable tools come first, and each says what to do.
    await expect(page.getByRole("heading", { level: 1, name: "Support desk" })).toBeVisible();
    const tools = page.getByRole("table", { name: "Tools" });
    const rows = tools.getByRole("row");
    await expect(rows).toHaveCount(5);
    await expect(rows.nth(1)).toContainText("Connect your account");
    await expect(rows.nth(2)).toContainText("Connect your account");
    await expect(rows.filter({ hasText: "search_pages" })).toContainText(
      "Ask your administrator for access to this tool.",
    );

    // The console asks the gateway for an authorization and sends the browser to the target system's
    // sign-in, which the fake gateway names after the connection it made for Jira.
    await page.route("https://auth.example.com/**", (route) => route.fulfill({ body: "Signed in" }));
    const authorization = page.waitForRequest(
      (request) => request.method() === "POST" && request.url().endsWith("/connection-authorizations"),
    );
    const signIn = page.waitForRequest((request) => request.url().startsWith("https://auth.example.com/"));
    await page.getByRole("button", { name: "Connect your Jira account" }).click();
    await authorization;
    expect((await signIn).url()).toMatch(/^https:\/\/auth\.example\.com\/authorize\?state=/u);
  });

  test("back from the sign-in, the account is connected, the tools are ready and the client setup copies", async ({
    page,
  }) => {
    // The gateway returns the browser to My connections once the person signed in.
    await openStory(page, "routes-connections--connection-connected");
    await expect(page.getByText("Account connected")).toBeVisible();
    const connections = page.getByRole("table", { name: "My connections" });
    await expect(connections.getByRole("row").filter({ hasText: "Jira" }).getByText("Active")).toBeVisible();

    await openStory(page, "routes-catalog-virtual-server--catalog-virtual-server");
    const tools = page.getByRole("table", { name: "Tools" });
    await expect(
      tools.getByRole("row").filter({ hasText: "search_issues" }).getByText("Ready"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Connect your Jira account" })).toHaveCount(0);

    // Claude Code: copy the command.
    await recordClipboard(page);
    await page.getByRole("button", { name: "Copy command" }).click();
    await expect.poll(() => page.evaluate(() => Reflect.get(window, "copied") as string[])).toHaveLength(1);
    const [command] = await page.evaluate(() => Reflect.get(window, "copied") as string[]);
    expect(command).toMatch(
      /^claude mcp add --transport http support-desk 'https?:\/\/[^']+\/api\/mcp-gateway\/v1\/mcp\/support-desk'$/u,
    );

    // Cursor: the install link.
    await page.getByRole("tab", { name: "Cursor" }).click();
    await expect(page.getByRole("link", { name: "Add to Cursor" })).toHaveAttribute(
      "href",
      /^cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?/u,
    );
  });
});

test.describe("the catalog's filters in the console", () => {
  test("shows the tools a person cannot use yet when asked, with why", async ({ page }) => {
    await openStory(page, "routes-catalog--catalog");

    const table = page.getByRole("table", { name: "Catalog" });
    await expect(table.getByText("Support desk")).toBeVisible();
    await expect(table.getByText("Nothing to connect")).toBeVisible();

    await page.getByRole("switch", { name: "Also show tools you cannot use yet" }).click();
    await expect(table.getByRole("row").filter({ hasText: "Engineering" })).toContainText(
      "1 not available to you",
    );
  });

  test("says when nothing is usable and how to see what exists", async ({ page }) => {
    await openStory(page, "routes-catalog--nothing-usable");

    await expect(page.getByText("No tools available to you yet")).toBeVisible();
    await page.getByRole("button", { name: "Show all tools" }).click();
    await expect(page.getByRole("table", { name: "Catalog" }).getByText("Engineering")).toBeVisible();
  });

  test("reads on when a page holds nothing usable but more follow", async ({ page }) => {
    await openStory(page, "routes-catalog--one-per-page");

    // "Engineering", first by name, offers nothing usable, so the first page is empty.
    await expect(page.getByRole("table", { name: "Catalog" }).getByText("Support desk")).toBeVisible();
    await expect(page.getByText("No tools available to you yet")).toHaveCount(0);
    // The empty page was replaced, not stacked: there is no page to go back to.
    await expect(page.getByRole("button", { name: "Previous page" })).toHaveCount(0);
  });
});

test.describe("the catalog's virtual servers in the console", () => {
  test("describes the tools in the console's language, and in English where the server gave no other", async ({
    page,
  }) => {
    await openStory(page, "routes-catalog-virtual-server--german");

    const tools = page.getByRole("table", { name: "Tools" });
    await expect(tools.getByText("Vorgänge mit JQL suchen.")).toBeVisible();
    await expect(tools.getByText("Read one issue with its comments.")).toBeVisible();
  });

  test("says what to do when an account cannot be connected", async ({ page }) => {
    await openStory(page, "routes-catalog-virtual-server--connections-unavailable");

    await page.getByRole("button", { name: "Connect your Jira account" }).click();
    await expect(
      page.getByText("The gateway cannot store connections yet. Ask your administrator to configure it."),
    ).toBeVisible();
  });

  test("names the next step for a virtual server that is not in the catalog", async ({ page }) => {
    await openStory(page, "routes-catalog-virtual-server--not-in-catalog");

    await expect(page.getByText("This virtual server is not in the catalog")).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to the catalog" })).toBeVisible();
  });
});
