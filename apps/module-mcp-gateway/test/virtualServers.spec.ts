import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import { fixtureId } from "./fixtures/services/fixtureId.ts";
import { consoleLocationOf, gatewayRequests, toastsOf } from "./support/storyPlatform.ts";

/**
 * The requests of `method` the open story sent so far.
 * @param page The test's page.
 * @param method The method.
 * @returns The requests.
 */
async function requestsOf(page: Page, method: string) {
  return (await gatewayRequests(page)).filter((request) => request.method === method);
}

/**
 * Types `name` and creates the virtual server.
 * @param page The test's page, with the form of a new virtual server open.
 * @param name The virtual server's name.
 */
async function submit(page: Page, name: string): Promise<void> {
  await page.getByLabel(/^Name/u).fill(name);
  await page.getByRole("button", { name: "Create virtual server" }).click();
}

test.describe("virtual servers in the console: the list", () => {
  test("lists the virtual servers with their tools, servers and unavailable tools", async ({ page }) => {
    await openStory(page, "routes-virtual-servers--virtual-servers");

    const table = page.getByRole("table", { name: "Virtual servers" });
    const support = table.getByRole("row").filter({ has: page.getByRole("link", { name: "Support desk" }) });
    await expect(support.getByText("5 tools")).toBeVisible();
    await expect(support.getByText("1 unavailable")).toBeVisible();
    await expect(support.getByText("Jira, Confluence, Legacy CRM")).toBeVisible();
  });

  test("says when a virtual server does not exist", async ({ page }) => {
    await openStory(page, "routes-virtual-server--missing");

    await expect(page.getByText("This virtual server does not exist")).toBeVisible();
  });
});

test.describe("virtual servers in the console: the status of the tools", () => {
  test("shows a tool's status as unknown when the definitions cannot be read", async ({ page }) => {
    await openStory(page, "routes-virtual-server--tools-unknown");

    await expect(page.getByText("The status of the tools cannot be checked")).toBeVisible();
    const tools = page.getByRole("table", { name: "Tools of the virtual server" });
    await expect(tools.getByText("Status unknown").first()).toBeVisible();
    await expect(tools.getByText("Available")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

test.describe("virtual servers in the console: the size of the tool list", () => {
  const longest = "Tools with the longest descriptions";

  test("estimates the size of the tools clients see and names the longest descriptions", async ({ page }) => {
    await openStory(page, "routes-virtual-server--virtual-server");

    // Without the blocked server's tool and the one whose changed definition awaits re-approval.
    await expect(page.getByText(/^Estimated size: about \d+ tokens for 3 available tools\.$/u)).toBeVisible();
    const rows = page.getByRole("table", { name: longest }).getByRole("row");
    await expect(rows).toHaveCount(4);
    await expect(rows.nth(1)).toContainText("jira__get_issue");
    await expect(rows.nth(2)).toContainText("jira__search_issues");
    await expect(rows.nth(3)).toContainText("confluence__search_pages");
    await expect(rows.nth(1).getByRole("link", { name: "Jira" })).toHaveAttribute(
      "href",
      `/mcp-gateway/servers/${fixtureId("srv", 1)}`,
    );
    await expect(page.getByText("This tool list is unusually large")).toHaveCount(0);
  });

  test("counts the definition as clients receive it", async ({ page }) => {
    await openStory(page, "routes-virtual-server--engineering");

    const listed = {
      name: "jira__create_issue",
      description: "Create an issue in a project.",
      inputSchema: { type: "object" },
    };
    const tokens = Math.ceil(JSON.stringify(listed).length / 4);
    await expect(
      page.getByText(`Estimated size: about ${tokens} tokens for 1 available tool.`),
    ).toBeVisible();
  });

  test("counts every page of the tools and hints at an unusually large list", async ({ page }) => {
    await openStory(page, "routes-virtual-server--large-tool-list");

    await expect(page.getByText("This tool list is unusually large")).toBeVisible();
    await expect(page.getByText(/^Estimated size: .* for 250 available tools\.$/u)).toBeVisible();
    const rows = page.getByRole("table", { name: longest }).getByRole("row");
    await expect(rows).toHaveCount(6);
    await expect(rows.nth(1)).toContainText("jira__report_250");
  });

  test("gives no size when the definitions cannot be read", async ({ page }) => {
    await openStory(page, "routes-virtual-server--tools-unknown");

    await expect(
      page.getByText("The size cannot be estimated while the status of a tool is unknown."),
    ).toBeVisible();
    await expect(page.getByText(/^Estimated size/u)).toHaveCount(0);
  });
});

test.describe("virtual servers in the console: a blocked server", () => {
  test("shows the tools of a blocked server as unavailable and who has access to its tools", async ({
    page,
  }) => {
    await openStory(page, "routes-virtual-server--virtual-server");

    const tools = page.getByRole("table", { name: "Tools of the virtual server" });
    await expect(
      tools.getByRole("row").filter({ hasText: "crm__find_customer" }).getByText("Server blocked"),
    ).toBeVisible();
    await expect(
      tools
        .getByRole("row")
        .filter({ hasText: "confluence__update_page" })
        .getByText("Changed definition awaits re-approval"),
    ).toBeVisible();
    await expect(page.getByText("2 tools are unavailable")).toBeVisible();
    // Who has access: the platform team's grant on Jira's tools, linked to Jira's access.
    const grants = page.getByRole("table", { name: "Grants on its tools" });
    await expect(grants.getByRole("link", { name: "Jira" })).toHaveAttribute(
      "href",
      `/mcp-gateway/access/servers/${fixtureId("srv", 1)}`,
    );
    await expect(grants.getByRole("row")).toHaveCount(2);
  });
});

test.describe("virtual servers in the console: creating one", () => {
  test("creates a virtual server from tools of two approved servers and shows its MCP URL", async ({
    page,
  }) => {
    await openStory(page, "routes-virtual-servers--virtual-servers");

    await page.getByRole("link", { name: "New virtual server" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "New virtual server" })).toBeVisible();
    await page.getByLabel(/^Name/u).fill("Sales Assistant");
    await expect(page.getByLabel(/^URL name/u)).toHaveValue("sales-assistant");

    await expect(page.getByRole("group", { name: "Jira" })).toBeVisible();
    // A blocked server's tools and those of a server awaiting approval cannot be picked.
    await expect(page.getByRole("group", { name: "Legacy CRM" })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "list_tickets" })).toHaveCount(0);
    // A tool whose changed definition waits for re-approval can be picked, but says it is not served yet.
    await expect(page.getByText(/Changed definition awaits re-approval/u)).toBeVisible();
    await page.getByRole("checkbox", { name: "search_issues" }).click();
    await page.getByRole("checkbox", { name: "get_page" }).click();
    await expect(page.getByText("2 tools selected")).toBeVisible();
    const names = page.getByRole("table", { name: "Names of the selected tools" });
    await expect(names.getByText("jira__search_issues")).toBeVisible();
    await expect(names.getByText("confluence__get_page")).toBeVisible();

    await page.getByRole("button", { name: "Create virtual server" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Sales Assistant" })).toBeVisible();
    const origin = await page.evaluate(() => window.location.origin);
    await expect(page.getByRole("textbox", { name: /MCP URL/u })).toHaveValue(
      `${origin}/api/mcp-gateway/v1/mcp/sales-assistant`,
    );
    await expect(page.getByRole("button", { name: "Copy the MCP URL" })).toBeVisible();
    expect((await consoleLocationOf(page)).pathname).toBe(
      `/mcp-gateway/virtual-servers/${fixtureId("vsr", 101)}`,
    );
    const [created] = await requestsOf(page, "POST");
    expect(created?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/u);
    expect(await toastsOf(page)).toEqual([{ title: "Virtual server created", tone: "success" }]);
    const tools = page.getByRole("table", { name: "Tools of the virtual server" });
    await expect(tools.getByText("Available")).toHaveCount(2);
  });

  const proposals: readonly (readonly [string, string])[] = [
    ["Sales Assistant", "sales-assistant"],
    ["  Über Größe & Maß ", "uber-grosse-mass"],
    ["2026 Finance -- Q4!", "finance-q4"],
    ["Team 42 / Ops", "team-42-ops"],
    ["!!!", ""],
    ["a".repeat(80), "a".repeat(63)],
  ];
  for (const [name, slug] of proposals)
    test(`proposes the URL name ${JSON.stringify(slug)} for ${JSON.stringify(name)}`, async ({ page }) => {
      await openStory(page, "routes-new-virtual-server--new-virtual-server");

      await page.getByLabel(/^Name/u).fill(name);

      await expect(page.getByLabel(/^URL name/u)).toHaveValue(slug);
    });
});

test.describe("virtual servers in the console: refused values", () => {
  test("refuses an invalid name and URL name before anything is sent", async ({ page }) => {
    await openStory(page, "routes-new-virtual-server--new-virtual-server");

    await page.getByLabel(/^URL name/u).fill("1-Bad");
    await page.getByRole("button", { name: "Create virtual server" }).click();

    await expect(page.getByText("Enter a name.")).toBeVisible();
    await expect(page.getByLabel(/^Name/u)).toBeFocused();
    await expect(page.getByText(/^Use lower-case letters, digits and dashes/u)).toBeVisible();
    expect((await gatewayRequests(page)).filter((request) => request.method !== "GET")).toEqual([]);
  });

  test("says when the URL name is taken", async ({ page }) => {
    await openStory(page, "routes-new-virtual-server--new-virtual-server");

    await submit(page, "Support desk");

    await expect(page.getByText("Another virtual server already uses this URL name.")).toBeVisible();
  });
});

test.describe("virtual servers in the console: tools that become unavailable", () => {
  test("keeps a picked tool whose server is blocked meanwhile visible until it is removed", async ({
    page,
  }) => {
    await openStory(page, "routes-new-virtual-server--jira-blocked-meanwhile");
    await page.getByLabel(/^Name/u).fill("Support");
    await expect(page.getByRole("group", { name: "Jira" })).toBeVisible();
    // Found through its description; the search stays while its server is blocked.
    await page.getByLabel("Search tools").fill("comments");
    await page.getByRole("group", { name: "Jira" }).getByRole("checkbox", { name: "get_issue" }).click();

    await page.evaluate(() => {
      Reflect.set(window, "jiraBlocked", true);
      (Reflect.get(window, "storyPlatform") as { emit: (event: { type: string }) => void }).emit({
        type: "mcp-gateway.server.blocked",
      });
    });
    const gone = page.getByRole("group", { name: "No longer available" });
    await expect(gone.getByText(/its server was blocked or removed/u)).toBeVisible();
    await expect(page.getByRole("group", { name: "Jira" })).toHaveCount(0);
    await page.getByRole("button", { name: "Create virtual server" }).click();
    await expect(
      page.getByText("Remove the tools that are no longer selectable before saving."),
    ).toBeVisible();
    expect(await requestsOf(page, "POST")).toEqual([]);

    await gone.getByRole("checkbox", { name: "get_issue" }).click();
    await expect(gone).toHaveCount(0);
  });
});

test.describe("virtual servers in the console: a lost answer", () => {
  test("recovers a create whose answer was lost, also after other values were tried", async ({ page }) => {
    await openStory(page, "routes-new-virtual-server--lost-answer");
    await page.getByLabel(/^URL name/u).fill("sales");

    await submit(page, "Sales");
    await expect(page.getByText(/^Try again in a moment/u)).toBeVisible();
    await submit(page, "Sales team");
    await expect(page.getByText("Another virtual server already uses this URL name.")).toBeVisible();
    await submit(page, "Sales");

    await expect(page.getByRole("heading", { level: 1, name: "Sales" })).toBeVisible();
    const keys = (await requestsOf(page, "POST")).map((request) => request.headers["idempotency-key"]);
    expect(keys[2]).toBe(keys[0]);
    expect(keys[1]).not.toBe(keys[0]);
  });
});

test.describe("virtual servers in the console: editing one", () => {
  test("edits the tools, keeps the URL name and refuses names that collide", async ({ page }) => {
    await openStory(page, "routes-edit-virtual-server--removed-tool");

    await expect(page.getByRole("heading", { level: 1, name: "Edit virtual server" })).toBeVisible();
    await expect(page.getByLabel(/^URL name/u)).not.toBeEditable();
    const unavailable = page.getByRole("group", { name: "No longer available" });
    await expect(unavailable.getByText(/Server removed/u)).toBeVisible();

    await page.getByRole("group", { name: "Jira" }).getByRole("checkbox", { name: "search_issues" }).click();
    await expect(page.getByText("Several tools have the same name")).toBeVisible();
    await expect(page.getByText("Collision", { exact: true })).toHaveCount(2);
    await page.getByRole("button", { name: "Save changes" }).click();
    expect(await requestsOf(page, "PATCH")).toEqual([]);

    await unavailable.getByRole("checkbox", { name: "search_issues" }).click();
    await expect(page.getByText("Several tools have the same name")).toHaveCount(0);
    await page.getByLabel(/^Name/u).fill("Engineering tools");
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Engineering tools" })).toBeVisible();
    // The `PATCH` carried the version the form started from and the changed values.
    const [patch] = await requestsOf(page, "PATCH");
    expect(patch?.headers["if-match"]).toBe(`"${fixtureId("vsr", 2)}-1"`);
    const body = patch?.body as { data: { attributes: Record<string, unknown> } } | undefined;
    expect(body?.data.attributes).toEqual({
      name: "Engineering tools",
      description: "",
      tools: [{ toolId: fixtureId("tol", 1) }],
    });
  });
});

test.describe("virtual servers in the console: deleting one", () => {
  test("deletes a virtual server after a confirmation", async ({ page }) => {
    await openStory(page, "routes-virtual-server--engineering");

    await page.getByRole("button", { name: "Delete" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete Engineering?" });
    await expect(dialog.getByText(/\/api\/mcp-gateway\/v1\/mcp\/engineering/u)).toBeVisible();
    await dialog.getByRole("button", { name: "Delete virtual server" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Virtual servers" })).toBeVisible();
    expect((await consoleLocationOf(page)).pathname).toBe("/mcp-gateway/virtual-servers");
    const [deleted] = await requestsOf(page, "DELETE");
    expect(deleted?.headers["if-match"]).toBe(`"${fixtureId("vsr", 2)}-1"`);
    await expect(page.getByRole("link", { name: "Engineering" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Support desk" })).toBeVisible();
  });
});
