import { permissions, slug } from "@fundusstack/mcp-gateway-contracts";
import { serverTabs, type ServerTabsProps } from "@fundusstack/mcp-gateway-contracts/extension-points";
import { defineModule, definePlugin, platformNavigationItems } from "@fundusstack/module-sdk";
import {
  createModulePagesRouter,
  createTestPlatform,
  uncoveredRoutes,
} from "@fundusstack/module-sdk/testing";
import { isNavigationIconName } from "@fundusstack/ui";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { consoleAreas } from "./constants/consoleAreas.ts";
import de from "./locales/de/translation.json";
import en from "./locales/en/translation.json";
import module from "./module.ts";
import * as routeStories from "./routes/consoleRoute.stories.tsx";
import type { RouteParameter } from "./routes/consoleRoute.stories.tsx";
import { fakeGateway } from "./services/fakeGateway.ts";
import { fixtureId } from "./constants/gatewayFixtures.ts";
import { gatewayFetch } from "./services/gatewayFetch.ts";
import { openConsole } from "./services/openConsole.tsx";

afterEach(cleanup);

/** The dotted keys of a nested resource. */
function keysOf(resource: object, prefix = ""): string[] {
  return Object.entries(resource).flatMap(([key, value]) =>
    typeof value === "string" ? [`${prefix}${key}`] : keysOf(value as object, `${prefix}${key}.`),
  );
}

/** The navigation items of the console a user with `granted` sees, by path. */
async function navigationOf(granted: readonly string[]): Promise<string[]> {
  const test = createTestPlatform({ module: { slug }, permissions: granted });
  const registered = await test.register(module);
  expect(registered.isOk).toBe(true);
  return test.registry
    .resolve(platformNavigationItems)
    .map((plugin) => (plugin.meta as { path: string }).path);
}

describe("the module configuration", () => {
  it("passes the host's checks and offers the server tabs", async () => {
    const test = createTestPlatform({ module: { slug }, permissions: [permissions.use] });

    expect(await test.register(module)).toMatchObject({ isOk: true });
    expect(module.slug).toBe("mcp-gateway");
    expect(module.extensionPoints).toEqual([serverTabs]);
  });

  it("has one navigation item per console area, in English and German, with an icon of @fundusstack/ui", () => {
    const items = (module.plugins ?? [])
      .filter((plugin) => plugin.extensionPoint === platformNavigationItems)
      .map((plugin) => plugin.meta as { label: { en: string; de: string }; icon: string; path: string });

    expect(items.map((item) => item.path)).toEqual(Object.values(consoleAreas).map((area) => area.path));
    for (const item of items) {
      expect(Object.keys(item.label)).toEqual(["en", "de"]);
      expect(isNavigationIconName(item.icon)).toBe(true);
    }
  });

  it("is off without mcp-gateway.use and shows each area's navigation item only with its permission", async () => {
    expect(await navigationOf([permissions.manageServers])).toEqual([]);
    expect(await navigationOf([permissions.use])).toEqual(["/", "/catalog", "/connections"]);
    expect(await navigationOf([permissions.use, permissions.approveServers, permissions.readAudit])).toEqual([
      "/",
      "/catalog",
      "/connections",
      "/approvals",
      "/audit",
    ]);
    expect(await navigationOf(Object.values(permissions))).toEqual(
      Object.values(consoleAreas).map((area) => area.path),
    );
  });

  it("has a story in consoleRoute.stories.tsx for every page", async () => {
    const { router } = await createModulePagesRouter({ module, permissions: [permissions.use] });
    const paths = Object.entries(routeStories)
      .filter(([name]) => name !== "default")
      .map(([, story]) => `/${slug}${(story.parameters as { route: RouteParameter }).route.path}`);

    expect(uncoveredRoutes(router, paths)).toEqual([]);
  });
});

describe("the pages", () => {
  it.each([
    ["", "Overview", []],
    ["/catalog", "Catalog", []],
    ["/connections", "My connections", []],
    ["/servers", "Servers", [permissions.manageServers]],
    ["/servers/new", "Register a server", [permissions.manageServers]],
    ["/approvals", "Approvals", [permissions.approveServers]],
    ["/virtual-servers", "Virtual servers", [permissions.manageServers]],
    ["/virtual-servers/new", "New virtual server", [permissions.manageServers]],
    ["/access", "Access", [permissions.manageServers]],
    ["/kill-switches", "Kill switches", [permissions.useKillSwitch]],
    ["/audit", "Audit", [permissions.readAudit]],
    ["/audit/reidentifications", "Re-identifications", [permissions.readAudit, permissions.reidentifyAudit]],
  ])("opens /mcp-gateway%s with the page %s", async (path, title, granted) => {
    await openConsole(path, { permissions: granted });

    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeDefined();
    expect(screen.queryByText("You cannot open this area")).toBeNull();
  });

  it.each([
    "/servers",
    "/servers/new",
    "/approvals",
    "/virtual-servers",
    "/virtual-servers/new",
    "/access",
    "/kill-switches",
    "/audit",
    "/audit/reidentifications",
  ])("explains %s to a user without its permission", async (path) => {
    const { test } = await openConsole(path);

    expect(await screen.findByText("You cannot open this area")).toBeDefined();
    expect(test.requests).toEqual([]);
  });

  it("shows German texts in German, and English again when the user changes the language", async () => {
    const { test } = await openConsole("/connections", { language: "de" });

    expect(await screen.findByRole("heading", { level: 1, name: "Meine Verbindungen" })).toBeDefined();
    act(() => test.setLanguage("en"));
    expect(await screen.findByRole("heading", { level: 1, name: "My connections" })).toBeDefined();
  });

  it("reads the gateway through the platform's fetch", async () => {
    // An approver's overview reads what waits for them and what is stopped; this gateway answers neither.
    const { test } = await openConsole("", { permissions: [permissions.approveServers] });
    const urls = () => test.requests.map((request) => new URL(request.url).pathname).toSorted();

    expect(await screen.findByRole("heading", { level: 2, name: "What is waiting for me?" })).toBeDefined();
    await waitFor(() =>
      expect(urls()).toEqual([
        "/api/mcp-gateway/v1/overview/pending",
        "/api/mcp-gateway/v1/overview/stopped",
      ]),
    );
    // The bus takes a subscription to every event type of the gateway.
    expect(test.errors).toEqual([]);
  });

  it("says when the gateway cannot be reached", async () => {
    await openConsole("", { fetch: gatewayFetch(503), permissions: [permissions.approveServers] });

    // Each card the gateway does not answer says so.
    const alerts = await screen.findAllByRole("alert");
    for (const alert of alerts) expect(alert.textContent).toContain("This answer could not be loaded");
  });
});

/** A tab of another module: what it renders with the server's id. */
function CostsTab({ serverId }: ServerTabsProps) {
  return <p>{`Costs of ${serverId}`}</p>;
}

/** The labels of the tabs on the page, in order. */
function tabLabels(): (string | null)[] {
  return screen.getAllByRole("tab").map((tab) => tab.textContent);
}

describe("the extension point serverTabs", () => {
  /** A module of another product that adds a tab to the page of a server, for holders of `x-costs.view`. */
  const costs = defineModule({
    slug: "x-costs",
    version: "1.0.0",
    plugins: [
      definePlugin(serverTabs, {
        meta: { label: { en: "Costs", de: "Kosten" } },
        isEnabled: ({ permissions: granted }) => granted.has("x-costs.view"),
        load: async () => CostsTab,
      }),
    ],
  });
  const jira = `/servers/${fixtureId("srv", 1)}`;
  const ownTabs = ["Overview", "Tools", "Credentials", "Virtual servers", "Activity"];

  it("shows the tab of another module after the gateway's own and renders it with the server's id", async () => {
    const { test } = await openConsole(jira, {
      permissions: [permissions.manageServers, "x-costs.view"],
      fetch: fakeGateway(),
    });
    expect(await test.register(costs)).toMatchObject({ isOk: true });

    await waitFor(() => expect(tabLabels()).toEqual([...ownTabs, "Costs"]));
    const costsTab = screen.getByRole("tab", { name: "Costs" });
    fireEvent.mouseDown(costsTab);
    fireEvent.focus(costsTab);
    expect(await screen.findByText(`Costs of ${fixtureId("srv", 1)}`)).toBeDefined();

    act(() => test.setPermissions([permissions.use, permissions.manageServers]));
    await waitFor(() => expect(tabLabels()).toEqual(ownTabs));
  });

  it("shows only the gateway's own tabs without a plugin", async () => {
    await openConsole(jira, { permissions: [permissions.manageServers], fetch: fakeGateway() });

    expect(await screen.findByRole("heading", { level: 1, name: "Jira" })).toBeDefined();
    expect(tabLabels()).toEqual(ownTabs);
  });
});

describe("translations", () => {
  it("have the same keys in English and German", () => {
    expect(keysOf(de).toSorted()).toEqual(keysOf(en).toSorted());
  });

  it("have a title, description and empty state for every area", () => {
    for (const area of Object.keys(consoleAreas)) {
      for (const key of ["title", "description", "emptyTitle", "emptyDescription"]) {
        expect(keysOf(en)).toContain(`pages.${area}.${key}`);
      }
    }
  });
});
