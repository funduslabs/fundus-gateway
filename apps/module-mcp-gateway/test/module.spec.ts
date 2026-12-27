import { PERMISSIONS, SLUG } from "@fundusstack/mcp-gateway-contracts";
import { serverTabs } from "@fundusstack/mcp-gateway-contracts/extension-points";
import { platformNavigationItems } from "@fundusstack/module-sdk";
import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import { createTestPlatform, type ITestPlatform } from "@fundusstack/module-sdk/fakes";
import { isNavigationIconName } from "@fundusstack/module-sdk/components";
import type { Page } from "playwright/test";
import { consoleAreas } from "../src/constants/consoleAreas.ts";
import { EVENT_REFETCH_DELAY_MS } from "../src/constants/EVENT_REFETCH_DELAY_MS.ts";
import de from "../src/locales/de/translation.json" with { type: "json" };
import en from "../src/locales/en/translation.json" with { type: "json" };
import module from "../src/module.ts";
import { fixtureId } from "./fixtures/services/fixtureId.ts";
import { gatewayRequests } from "./support/storyPlatform.ts";

/**
 * The dotted keys of a nested resource.
 * @param resource The resource.
 * @param prefix The keys' prefix.
 * @returns The keys.
 */
function keysOf(resource: object, prefix = ""): string[] {
  return Object.entries(resource).flatMap(([key, value]) =>
    typeof value === "string" ? [`${prefix}${key}`] : keysOf(value as object, `${prefix}${key}.`),
  );
}

/**
 * The navigation items of the console a user with `granted` sees, by path.
 * @param granted The user's permissions.
 * @returns The items' paths.
 */
async function navigationOf(granted: readonly string[]): Promise<string[]> {
  const platform = createTestPlatform({ module: { slug: SLUG }, permissions: granted });
  const registered = await platform.register(module);
  expect(registered.isOk).toBe(true);
  return platform.registry
    .resolve(platformNavigationItems)
    .map((plugin) => (plugin.meta as { path: string }).path);
}

/**
 * Moves the console of the open route story to `path` below `/mcp-gateway`,
 * after forgetting the requests sent so far.
 * @param page The test's page, with a route story open.
 * @param path The path.
 */
async function navigate(page: Page, path: string): Promise<void> {
  await page.evaluate(async (to) => {
    Reflect.set(window, "apiRequests", []);
    await (Reflect.get(window, "consoleNavigate") as (path: string) => Promise<void>)(to);
  }, path);
}

test.describe("the module configuration", () => {
  test("passes the host's checks and offers the server tabs", async () => {
    const platform = createTestPlatform({ module: { slug: SLUG }, permissions: [PERMISSIONS.use] });

    expect(await platform.register(module)).toMatchObject({ isOk: true });
    expect(module.slug).toBe("mcp-gateway");
    expect(module.extensionPoints).toEqual([serverTabs]);
  });

  test("has one navigation item per console area, in English and German, with an icon of @fundusstack/module-sdk/components", () => {
    const items = (module.plugins ?? [])
      .filter((plugin) => plugin.extensionPoint === platformNavigationItems)
      .map((plugin) => plugin.meta as { label: { en: string; de: string }; icon: string; path: string });

    expect(items.map((item) => item.path)).toEqual(Object.values(consoleAreas).map((area) => area.path));
    for (const item of items) {
      expect(Object.keys(item.label)).toEqual(["en", "de"]);
      expect(isNavigationIconName(item.icon)).toBe(true);
    }
  });

  test("is off without mcp-gateway.use and shows each area's navigation item only with its permission", async () => {
    expect(await navigationOf([PERMISSIONS.manageServers])).toEqual([]);
    expect(await navigationOf([PERMISSIONS.use])).toEqual(["/", "/catalog", "/connections"]);
    expect(await navigationOf([PERMISSIONS.use, PERMISSIONS.approveServers, PERMISSIONS.readAudit])).toEqual([
      "/",
      "/catalog",
      "/connections",
      "/approvals",
      "/audit",
    ]);
    expect(await navigationOf(Object.values(PERMISSIONS))).toEqual(
      Object.values(consoleAreas).map((area) => area.path),
    );
  });
});

/** Each page, its title and the story of a user who holds only the page's permission. */
const pages = [
  ["", "Overview", "routes-console--business-user"],
  ["/catalog", "Catalog", "routes-console--business-user"],
  ["/connections", "My connections", "routes-console--business-user"],
  ["/servers", "Servers", "routes-console--server-manager"],
  ["/servers/new", "Register a server", "routes-console--server-manager"],
  ["/approvals", "Approvals", "routes-console--approver"],
  ["/virtual-servers", "Virtual servers", "routes-console--server-manager"],
  ["/virtual-servers/new", "New virtual server", "routes-console--server-manager"],
  ["/access", "Access", "routes-console--server-manager"],
  ["/kill-switches", "Kill switches", "routes-console--kill-switch-user"],
  ["/audit", "Audit", "routes-console--audit-reader"],
  ["/audit/reidentifications", "Re-identifications", "routes-console--reidentifier"],
] as const;

/** The pages that need a permission besides `mcp-gateway.use`. */
const guarded = [
  "/servers",
  "/servers/new",
  "/approvals",
  "/virtual-servers",
  "/virtual-servers/new",
  "/access",
  "/kill-switches",
  "/audit",
  "/audit/reidentifications",
];

test.describe("the pages", () => {
  for (const [path, title, story] of pages)
    test(`opens /mcp-gateway${path} with the page ${title}`, async ({ page }) => {
      await openStory(page, story);
      await navigate(page, path);

      await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
      await expect(page.getByText("You cannot open this area")).toHaveCount(0);
    });

  for (const path of guarded)
    test(`explains ${path} to a user without its permission`, async ({ page }) => {
      await openStory(page, "routes-console--business-user");
      await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
      await navigate(page, path);

      await expect(page.getByText("You cannot open this area")).toBeVisible();
      expect(await gatewayRequests(page)).toEqual([]);
    });

  test("shows German texts in German, and English again when the user changes the language", async ({
    page,
  }) => {
    await openStory(page, "routes-console--german");
    await navigate(page, "/connections");
    await expect(page.getByRole("heading", { level: 1, name: "Meine Verbindungen" })).toBeVisible();

    await page.evaluate(() => (Reflect.get(window, "storyPlatform") as ITestPlatform).setLanguage("en"));

    await expect(page.getByRole("heading", { level: 1, name: "My connections" })).toBeVisible();
  });

  test("reads the gateway through the platform's fetch", async ({ page }) => {
    // An approver's overview reads what waits for them and what is stopped.
    await openStory(page, "routes-console--approver");

    await expect(page.getByRole("heading", { level: 2, name: "What is waiting for me?" })).toBeVisible();
    await expect
      .poll(async () =>
        (await gatewayRequests(page)).map((request) => new URL(request.url).pathname).toSorted(),
      )
      .toEqual(["/api/mcp-gateway/v1/overview/pending", "/api/mcp-gateway/v1/overview/stopped"]);
    // The bus takes a subscription to every event type of the gateway.
    expect(
      await page.evaluate(() => [...(Reflect.get(window, "storyPlatform") as ITestPlatform).errors]),
    ).toEqual([]);
  });

  test("says when the gateway cannot be reached", async ({ page }) => {
    await openStory(page, "routes-console--unreachable");

    // Each card the gateway does not answer says so.
    const alerts = page.getByRole("alert");
    await expect(alerts.first()).toBeVisible();
    for (const text of await alerts.allTextContents())
      expect(text).toContain("This answer could not be loaded");
  });
});

test.describe("the gateway's events", () => {
  test("refetch the gateway's answers once per burst of gateway events", async ({ page }) => {
    await openStory(page, "routes-servers--servers");
    await expect(page.getByRole("link", { name: "Jira" })).toBeVisible();
    const reads = async () =>
      (await gatewayRequests(page)).filter((request) => new URL(request.url).pathname.endsWith("/v1/servers"))
        .length;
    const before = await reads();

    await page.evaluate(() => {
      const platform = Reflect.get(window, "storyPlatform") as ITestPlatform;
      platform.emit({ type: "platform.user.invited" });
      for (let call = 0; call < 20; call += 1) platform.emit({ type: "mcp-gateway.server.approved" });
    });

    await expect.poll(reads).toBe(before + 1);
    await page.waitForTimeout(EVENT_REFETCH_DELAY_MS * 2);
    expect(await reads()).toBe(before + 1);
    // Every type of the contracts package is a server event type the bus takes.
    expect(
      await page.evaluate(() => [...(Reflect.get(window, "storyPlatform") as ITestPlatform).errors]),
    ).toEqual([]);
  });
});

test.describe("the extension point serverTabs", () => {
  const ownTabs = ["Overview", "Tools", "Credentials", "Virtual servers", "Activity"];

  test("shows the tab of another module after the gateway's own and renders it with the server's id", async ({
    page,
  }) => {
    await openStory(page, "routes-server--with-costs-tab");
    const tabs = page.getByRole("tab");

    await expect(tabs).toHaveText([...ownTabs, "Costs"]);
    await page.getByRole("tab", { name: "Costs" }).click();
    await expect(page.getByText(`Costs of ${fixtureId("srv", 1)}`)).toBeVisible();

    await page.evaluate(
      (granted) => (Reflect.get(window, "storyPlatform") as ITestPlatform).setPermissions(granted),
      [PERMISSIONS.use, PERMISSIONS.manageServers],
    );
    await expect(tabs).toHaveText(ownTabs);
  });

  test("shows only the gateway's own tabs without a plugin", async ({ page }) => {
    await openStory(page, "routes-server--approved-for-manager");

    await expect(page.getByRole("heading", { level: 1, name: "Jira" })).toBeVisible();
    await expect(page.getByRole("tab")).toHaveText(ownTabs);
  });
});

test.describe("translations", () => {
  test("have the same keys in English and German", () => {
    expect(keysOf(de).toSorted()).toEqual(keysOf(en).toSorted());
  });

  test("have a title, description and empty state for every area", () => {
    for (const area of Object.keys(consoleAreas)) {
      for (const key of ["title", "description", "emptyTitle", "emptyDescription"]) {
        expect(keysOf(en)).toContain(`pages.${area}.${key}`);
      }
    }
  });
});
