import { readFile } from "node:fs/promises";
import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Locator, Page } from "playwright/test";
import { pseudonyms } from "./fixtures/constants/pseudonyms.ts";
import { fixtureId } from "./fixtures/services/fixtureId.ts";
import { consoleLocationOf, gatewayRequests, toastsOf } from "./support/storyPlatform.ts";

/** An hour in milliseconds. */
const HOUR = 60 * 60 * 1000;

/** The explorer's table of calls. */
function callsOf(page: Page): Locator {
  return page.getByRole("table", { name: "Calls through the gateway" });
}

/**
 * Waits until the explorer lists `count` calls.
 * @param page The test's page, with the audit explorer open.
 * @param count The number of calls, without the table's header.
 */
async function expectCalls(page: Page, count: number): Promise<void> {
  await expect(callsOf(page).getByRole("row")).toHaveCount(count + 1);
}

/**
 * The URLs of the list requests the explorer sent so far, in order.
 * @param page The test's page, with the audit explorer open.
 * @returns The URLs.
 */
async function listRequests(page: Page): Promise<URL[]> {
  return (await gatewayRequests(page))
    .map((request) => new URL(request.url))
    .filter((url) => url.pathname.endsWith("/audit-records"));
}

/** The ends of the ranges the list asked for so far. */
async function rangeEnds(page: Page): Promise<number[]> {
  return (await listRequests(page))
    .filter((url) => url.searchParams.has("filter[to]"))
    .map((url) => Date.parse(url.searchParams.get("filter[to]")!));
}

/** The viewer leaves the page and comes back to it. */
async function comeBack(page: Page): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
}

/**
 * Clicks `button` and reads the file the console hands the browser, one JSON value per line.
 * @param page The test's page.
 * @param button The button that exports.
 * @returns The lines, each parsed as JSON.
 */
async function savedLines<T>(page: Page, button: Locator): Promise<T[]> {
  const download = page.waitForEvent("download");
  await button.click();
  const text = await readFile(await (await download).path(), "utf8");
  return text
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as T);
}

test.describe("the audit explorer", () => {
  test("lists calls by pseudonym, filters the denials and explains why one was blocked", async ({ page }) => {
    await openStory(page, "routes-audit--audit");

    await expectCalls(page, 7);
    // People are named by pseudonym only; the directory's names never appear.
    await expect(page.getByText(pseudonyms[0]).first()).toBeVisible();
    for (const name of ["Ben Builder", "Chris Requester", "Ada Admin"])
      await expect(page.getByText(name)).toHaveCount(0);
    // A service account keeps its name.
    await expect(page.getByText("Release bot")).toBeVisible();

    await page.getByRole("radio", { name: "Blocked" }).click();
    await expect.poll(async () => (await consoleLocationOf(page)).search).toEqual({ decision: "denied" });
    await expectCalls(page, 3);
    for (const row of await callsOf(page).getByRole("row").all())
      if (await row.getByRole("cell").count()) await expect(row.getByText("Blocked")).toBeVisible();

    await page
      .getByRole("link", { name: /^Why the call at .* was blocked$/u })
      .first()
      .click();
    const panel = page.getByRole("dialog", { name: "Why was this blocked?" });
    await expect(panel.getByText("Blocked: permission missing")).toBeVisible();
    await expect(panel.getByRole("heading", { name: "Next step" })).toBeVisible();
    await expect(panel.getByRole("link", { name: "Open the server's access" })).toHaveAttribute(
      "href",
      `/mcp-gateway/access/servers/${fixtureId("srv", 1)}`,
    );
    expect((await consoleLocationOf(page)).search).toEqual({
      decision: "denied",
      record: fixtureId("aud", 1),
    });

    // Only this caller's calls.
    await panel.getByRole("button", { name: "Show only this caller's calls" }).click();
    await expect
      .poll(async () => (await consoleLocationOf(page)).search)
      .toEqual({ decision: "denied", principal: pseudonyms[0] });
    await expectCalls(page, 1);
  });

  test("opens with the range and filters of a link, such as the would-be denials of a server", async ({
    page,
  }) => {
    await openStory(page, "routes-audit--would-be-denials");

    await expectCalls(page, 1);
    await expect(page.getByRole("radio", { name: "Custom" })).toHaveAttribute("aria-checked", "true");
    const [list] = await listRequests(page);
    const from = Date.parse(list!.searchParams.get("filter[from]")!);
    expect(Date.parse(list!.searchParams.get("filter[to]")!) - from).toBe(7 * 24 * HOUR);
    expect(list!.searchParams.get("filter[server]")).toBe(fixtureId("srv", 2));
    expect(list!.searchParams.get("filter[decision]")).toBe("observed");
  });

  test("pages through a long range and back", async ({ page }) => {
    await openStory(page, "routes-audit--long-range");
    await expectCalls(page, 50);

    await page.getByRole("button", { name: "Next page" }).click();
    await expectCalls(page, 12);
    await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();
    await page.getByRole("button", { name: "Previous page" }).click();
    await expectCalls(page, 50);
  });

  test("shows newer calls when the viewer comes back, as a call is no event, but keeps a later page", async ({
    page,
  }) => {
    await openStory(page, "routes-audit--long-range");
    await expectCalls(page, 50);
    const [first] = await rangeEnds(page);

    await page.waitForTimeout(5);
    await comeBack(page);

    await expect.poll(async () => Math.max(...(await rangeEnds(page)))).toBeGreaterThan(first!);
    await expectCalls(page, 50);
    await page.getByRole("button", { name: "Next page" }).click();
    await expectCalls(page, 12);
    const latest = Math.max(...(await rangeEnds(page)));

    await comeBack(page);

    // Nothing to wait for: the explorer must not ask again.
    await page.waitForTimeout(200);
    expect(Math.max(...(await rangeEnds(page)))).toBe(latest);
    await expectCalls(page, 12);
  });

  test("gives the focus back to the call's link when its details close", async ({ page }) => {
    await openStory(page, "routes-audit--audit");
    await expectCalls(page, 7);
    await callsOf(page).getByRole("row").nth(1).getByRole("link").click();
    const panel = page.getByRole("dialog");
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(panel).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute("data-record")))
      .toBe(fixtureId("aud", 7));
  });
});

test.describe("the audit explorer's exports", () => {
  test("exports the filtered range as OCSF, and the export is recorded", async ({ page }) => {
    await openStory(page, "routes-audit--denied-calls");
    await expectCalls(page, 3);

    const lines = await savedLines<Record<string, unknown>>(
      page,
      page.getByRole("button", { name: "Export OCSF" }),
    );

    expect(lines.map((line) => [line["class_uid"], line["action"]])).toEqual([
      [6003, "Denied"],
      [6003, "Denied"],
      [6003, "Denied"],
    ]);
    await expect
      .poll(async () => (await toastsOf(page)).map((toast) => toast.title))
      .toContain("Exported 3 calls as OCSF. The export was recorded.");
    const exports = (await gatewayRequests(page))
      .map((request) => new URL(request.url))
      .filter((url) => url.pathname.endsWith("/audit-records/export"));
    expect(exports).toHaveLength(1);
    expect(exports[0]!.searchParams.get("format")).toBe("ocsf");
    expect(exports[0]!.searchParams.get("filter[decision]")).toBe("denied");
    expect(Date.parse(exports[0]!.searchParams.get("filter[from]")!)).toBeLessThan(Date.now());
  });

  test("exports as JSON only the calls that had ended", async ({ page }) => {
    await openStory(page, "routes-audit--audit");
    await expectCalls(page, 7);

    const lines = await savedLines<{ id: string }>(page, page.getByRole("button", { name: "Export JSON" }));

    expect(lines.map((line) => line.id)).not.toContain(fixtureId("aud", 7));
    await expect
      .poll(async () => (await toastsOf(page)).map((toast) => toast.title))
      .toContain("Exported 6 calls as JSON. The export was recorded.");
    // A preset range is bounded at both ends, so the file holds what its label names.
    const exported = (await gatewayRequests(page))
      .map((request) => new URL(request.url))
      .find((url) => url.pathname.endsWith("/audit-records/export"));
    expect(exported?.searchParams.has("filter[to]")).toBe(true);
  });
});

test.describe("the audit explorer for someone who only reads the log", () => {
  test("lets someone who only reads the log filter by a call's server and tool", async ({ page }) => {
    // The lists of servers and virtual servers are empty for them, as the gateway answers (api.md rule 4).
    await openStory(page, "routes-audit--auditor-without-servers");
    const panel = page.getByRole("dialog", { name: "Why was this blocked?" });
    await panel.getByRole("button", { name: "Only this tool" }).click();

    await expect
      .poll(async () => (await consoleLocationOf(page)).search)
      .toEqual({ server: fixtureId("srv", 1), tool: fixtureId("tol", 1) });
    await expectCalls(page, 2);
    // The filters show the chosen ids, which the session cannot name.
    await expect(page.getByRole("combobox", { name: "Server", exact: true })).toContainText(
      fixtureId("srv", 1),
    );
    await expect(page.getByRole("combobox", { name: "Tool", exact: true })).toContainText(
      fixtureId("tol", 1),
    );
  });

  test("offers no re-identification to someone who only reads the log", async ({ page }) => {
    await openStory(page, "routes-audit--auditor");

    const panel = page.getByRole("dialog", { name: "Why was this blocked?" });
    await expect(panel.getByRole("button", { name: "Show only this caller's calls" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Request re-identification" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Re-identifications" })).toHaveCount(0);
  });
});

test.describe("the audit explorer's range and filters in the URL", () => {
  test("ends a preset range now and writes back only what differs from the defaults", async ({ page }) => {
    await openStory(page, "routes-audit--audit");
    await expectCalls(page, 7);
    expect((await consoleLocationOf(page)).search).toEqual({});

    await page.getByRole("radio", { name: "Last hour" }).click();
    await expect.poll(async () => (await consoleLocationOf(page)).search).toEqual({ range: "1h" });
    await expect.poll(async () => (await listRequests(page)).length).toBeGreaterThan(1);
    const latest = (await listRequests(page)).at(-1)!;
    const to = Date.parse(latest.searchParams.get("filter[to]")!);
    expect(to - Date.parse(latest.searchParams.get("filter[from]")!)).toBe(HOUR);
    expect(Math.abs(Date.now() - to)).toBeLessThan(60 * 1000);
  });

  test("keeps a custom range as it is", async ({ page }) => {
    await openStory(page, "routes-audit--custom-range");
    await expect(page.getByRole("radio", { name: "Custom" })).toHaveAttribute("aria-checked", "true");
    await expect.poll(async () => (await listRequests(page)).length).toBeGreaterThan(0);
    const [list] = await listRequests(page);
    expect(list!.searchParams.get("filter[from]")).toBe("2026-12-01T00:00:00.000Z");
    expect(list!.searchParams.get("filter[to]")).toBe("2026-12-02T00:00:00.000Z");
  });

  for (const [story, range, problem] of [
    ["reversed-range", "ends before it starts", "The end must be after the start."],
    ["range-without-start", "has no start", "Choose the start of the time range."],
  ] as const)
    test(`refuses a custom range that ${range}`, async ({ page }) => {
      await openStory(page, `routes-audit--${story}`);

      await expect(page.getByText(problem).first()).toBeVisible();
      await expect(callsOf(page)).toHaveCount(0);
      expect(await listRequests(page)).toEqual([]);
    });

  test("refuses a malformed end of a custom range instead of widening it", async ({ page }) => {
    await openStory(page, "routes-audit--malformed-end");

    // Both at the field and instead of the list.
    await expect(
      page.getByText("The end of the range is not a valid time. Choose it again or clear it."),
    ).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Export OCSF" })).toBeDisabled();
    await expect(callsOf(page)).toHaveCount(0);
    expect(await listRequests(page)).toEqual([]);
  });

  test("drops what is malformed in the URL and keeps the rest", async ({ page }) => {
    await openStory(page, "routes-audit--malformed-search");

    // An inherited property is no range, and an unknown decision is every decision.
    await expect(page.getByRole("radio", { name: "Last 24 hours" })).toHaveAttribute("aria-checked", "true");
    await expect.poll(async () => (await listRequests(page)).length).toBeGreaterThan(0);
    const [list] = await listRequests(page);
    expect(
      Date.parse(list!.searchParams.get("filter[to]")!) - Date.parse(list!.searchParams.get("filter[from]")!),
    ).toBe(24 * HOUR);
    expect(list!.searchParams.get("filter[server]")).toBe(fixtureId("srv", 1));
    expect(list!.searchParams.get("filter[principal]")).toBe(pseudonyms[0]);
    for (const dropped of ["filter[decision]", "filter[tool]"])
      expect(list!.searchParams.has(dropped)).toBe(false);
    // The malformed record opens no details.
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});

test.describe("the audit explorer's MCP clients", () => {
  test("names each call's client by its label and filters by it from a call's details", async ({ page }) => {
    await openStory(page, "routes-audit--client-call");
    const panel = page.getByRole("dialog", { name: "Call details" });
    await expect(panel.getByText("Client 2")).toBeVisible();
    await panel.getByRole("button", { name: "Show only this client's calls" }).click();

    await expect.poll(async () => (await consoleLocationOf(page)).search).toEqual({ client: "Client 2" });
    // The calls of the second person, the only one using Client 2; one is still running.
    await expectCalls(page, 3);
    await expect(page.getByRole("searchbox", { name: "MCP client" })).toHaveValue("Client 2");
  });

  test("filters by a label typed into the client field, and ignores anything else", async ({ page }) => {
    await openStory(page, "routes-audit--audit");
    await expectCalls(page, 7);
    const field = page.getByRole("searchbox", { name: "MCP client" });

    await field.fill("app_claude");
    await expect(page.getByText("Enter a label such as Client 2 or Console.")).toBeVisible();
    expect((await consoleLocationOf(page)).search).toEqual({});

    await field.fill("Client 1");
    await expect.poll(async () => (await consoleLocationOf(page)).search).toEqual({ client: "Client 1" });
    await expectCalls(page, 3);

    // No call of the fixtures was made in the console, whose label is a word of its own.
    await field.fill("Console");
    await expect.poll(async () => (await consoleLocationOf(page)).search).toEqual({ client: "Console" });
    await expect(page.getByText("No call matches the filters.")).toBeVisible();
  });
});
