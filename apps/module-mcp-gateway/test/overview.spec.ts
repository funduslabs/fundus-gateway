import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Locator, Page } from "playwright/test";
import { fixtureId } from "./fixtures/services/fixtureId.ts";
import { consoleLocationOf, gatewayRequests } from "./support/storyPlatform.ts";

/** A day in milliseconds. */
const DAY = 24 * 60 * 60 * 1000;

/** The overview's questions, in page order. */
const questions = {
  denied: "What was blocked?",
  usage: "Which clients access which systems?",
  pending: "What is waiting for me?",
  wouldBeDenied: "What would enforcement block?",
  stopped: "Is anything stopped?",
} as const;

/**
 * The overview's card that answers `question`.
 * @param page The test's page, with the overview open.
 * @param question The card's heading.
 * @returns The card.
 */
function cardOf(page: Page, question: string): Locator {
  return page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: question }) });
}

/**
 * Waits until the audit explorer lists `count` calls.
 * @param page The test's page, with the audit explorer open.
 * @param count The number of calls, without the table's header.
 */
async function expectCalls(page: Page, count: number): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: "Audit" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Calls through the gateway" }).getByRole("row")).toHaveCount(
    count + 1,
  );
}

/**
 * The URLs of the blocked calls' requests the overview sent so far, in order.
 * @param page The test's page, with the overview open.
 * @returns The URLs.
 */
async function denialRequests(page: Page): Promise<URL[]> {
  return (await gatewayRequests(page))
    .map((request) => new URL(request.url))
    .filter((url) => url.pathname.endsWith("/overview/denials"));
}

/** The ends of the ranges the blocked calls' requests counted so far. */
async function countedEnds(page: Page): Promise<number[]> {
  return (await denialRequests(page)).map((url) => Date.parse(url.searchParams.get("filter[to]")!));
}

test.describe("the overview's cards", () => {
  for (const [story, cards] of [
    ["overview", ["denied", "usage", "pending", "wouldBeDenied", "stopped"]],
    ["audit-reader", ["denied", "usage", "wouldBeDenied"]],
    ["audit-reader-reidentifying", ["denied", "usage", "pending", "wouldBeDenied"]],
    ["approver", ["pending", "stopped"]],
    ["kill-switch-user", ["stopped"]],
    ["server-manager", ["stopped"]],
  ] as const)
    test(`${story} sees ${cards.join(", ")}`, async ({ page }) => {
      await openStory(page, `routes-overview--${story}`);

      const headings = page.getByRole("heading", { level: 2 });
      await expect(headings).toHaveText(cards.map((card) => questions[card]));
    });

  // Re-identifying needs the audit log too.
  for (const story of ["reidentifying-only", "no-questions"])
    test(`${story} sees the way to the catalog and asks the gateway nothing`, async ({ page }) => {
      await openStory(page, `routes-overview--${story}`);

      await expect(page.getByText("No questions to answer for your role")).toBeVisible();
      await expect(page.getByRole("link", { name: "Open the catalog" })).toHaveAttribute(
        "href",
        "/mcp-gateway/catalog",
      );
      await expect(page.getByRole("heading", { level: 2 })).toHaveCount(0);
      expect(await gatewayRequests(page)).toEqual([]);
    });
});

test.describe("the overview", () => {
  test("answers security's questions and offers the stop, without naming callers", async ({ page }) => {
    await openStory(page, "routes-overview--overview");

    const blocked = cardOf(page, questions.denied);
    await expect(
      blocked.getByText("3 calls of 3 people were blocked on 3 tools of 2 servers in the last 7 days."),
    ).toBeVisible();
    // Callers are counted, never named.
    for (const name of ["Ben Builder", "Chris Requester", "Ada Admin"])
      await expect(page.getByText(name)).toHaveCount(0);
    await expect(cardOf(page, questions.stopped).getByRole("button", { name: "Stop…" })).toBeVisible();
  });

  test("shows German texts in German", async ({ page }) => {
    await openStory(page, "routes-overview--german");

    await expect(page.getByRole("heading", { level: 2, name: "Was wurde blockiert?" })).toBeVisible();
    await expect(page.getByText("Kill-Switches stoppen 0 Server, 1 Tool und 0 Personen.")).toBeVisible();
  });
});

test.describe("the overview's blocked calls", () => {
  test("link a blocked tool to its blocked calls in exactly the counted range", async ({ page }) => {
    await openStory(page, "routes-overview--last-day");
    const byTool = cardOf(page, questions.denied).getByRole("table", { name: "Blocked calls per tool" });
    await expect(byTool.getByRole("row").filter({ hasText: "search_issues" })).toHaveText(
      "search_issuesJira11",
    );
    const [counted] = await denialRequests(page);

    await byTool.getByRole("link", { name: "search_issues" }).click();

    await expectCalls(page, 1);
    await expect(page.getByRole("table", { name: "Calls through the gateway" })).toContainText("Blocked");
    const { pathname, search } = await consoleLocationOf(page);
    expect(pathname).toBe("/mcp-gateway/audit");
    expect(search).toEqual({
      range: "custom",
      from: counted!.searchParams.get("filter[from]"),
      to: counted!.searchParams.get("filter[to]"),
      decision: "denied",
      tool: fixtureId("tol", 1),
    });
    expect(Date.parse(search["to"] as string) - Date.parse(search["from"] as string)).toBe(DAY);
  });

  test("open all blocked calls of the period", async ({ page }) => {
    await openStory(page, "routes-overview--overview");

    await cardOf(page, questions.denied).getByRole("link", { name: "Open the blocked calls" }).click();

    await expectCalls(page, 3);
    expect((await consoleLocationOf(page)).search).toMatchObject({ decision: "denied" });
  });
});

test.describe("the overview's usage", () => {
  test("links a virtual server to the calls through it", async ({ page }) => {
    await openStory(page, "routes-overview--overview");
    const usage = cardOf(page, questions.usage);
    await expect(
      usage.getByText(
        "7 calls of 4 people were recorded through 2 virtual servers to 2 servers in the last 7 days, refused ones included.",
      ),
    ).toBeVisible();

    await usage
      .getByRole("table", { name: "Calls per virtual server" })
      .getByRole("link", { name: "Engineering" })
      .click();

    await expectCalls(page, 1);
    expect((await consoleLocationOf(page)).search).toMatchObject({ virtualServer: fixtureId("vsr", 2) });
  });

  test("links a server to the calls to it", async ({ page }) => {
    await openStory(page, "routes-overview--overview");

    await cardOf(page, questions.usage)
      .getByRole("table", { name: "Calls per server" })
      .getByRole("link", { name: "Confluence" })
      .click();

    await expectCalls(page, 3);
    expect((await consoleLocationOf(page)).search).toMatchObject({ server: fixtureId("srv", 2) });
  });
});

test.describe("the overview's waiting requests", () => {
  test("says what waits and opens the approvals inbox", async ({ page }) => {
    await openStory(page, "routes-overview--overview");
    const pending = cardOf(page, questions.pending);
    await expect(
      pending.getByText(/^1 server and 1 tool definition wait for your approval; the oldest was asked/u),
    ).toBeVisible();
    // Chris asked about the first pseudonym; the test user's own requests never wait for them.
    await expect(
      pending.getByText(/^1 request to re-identify a caller waits for your decision/u),
    ).toBeVisible();

    await pending.getByRole("link", { name: "Open the approvals" }).click();

    await expect(page.getByRole("table", { name: "Approval requests" }).getByRole("row")).toHaveCount(3);
  });

  test("opens the re-identifications that wait", async ({ page }) => {
    await openStory(page, "routes-overview--overview");

    await cardOf(page, questions.pending).getByRole("link", { name: "Open the re-identifications" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Re-identifications" })).toBeVisible();
  });

  test("leave out what the viewer may not decide", async ({ page }) => {
    await openStory(page, "routes-overview--approver-without-requests");
    const pending = cardOf(page, questions.pending);

    await expect(pending.getByText("No approval request waits for you.")).toBeVisible();
    await expect(pending.getByText(/re-identify/u)).toHaveCount(0);
    await expect(pending.getByRole("link", { name: "Open the re-identifications" })).toHaveCount(0);
  });
});

test.describe("the overview's would-be denials", () => {
  test("links a would-be denial to its observed calls", async ({ page }) => {
    await openStory(page, "routes-overview--overview");
    const would = cardOf(page, questions.wouldBeDenied);
    await expect(
      would.getByText("Enforcement would have blocked 37 calls of 5 people on 2 tools in the last 7 days."),
    ).toBeVisible();

    // The tool's current name, once its server's tools are read.
    await would.getByRole("link", { name: "search_pages" }).click();

    await expectCalls(page, 1);
    await expect(page.getByRole("table", { name: "Calls through the gateway" })).toContainText("Observed");
    expect((await consoleLocationOf(page)).search).toMatchObject({
      decision: "observed",
      tool: fixtureId("tol", 4),
    });
  });
});

test.describe("the overview's names", () => {
  test("name a would-be denial's tool and server only to who may read servers", async ({ page }) => {
    await openStory(page, "routes-overview--audit-reader");
    const would = cardOf(page, questions.wouldBeDenied);
    const first = would.getByRole("table", { name: "Would-be denials per tool" }).getByRole("row").nth(1);

    await expect(first.getByRole("link", { name: fixtureId("tol", 4) })).toBeVisible();
    await expect(first.getByText(fixtureId("srv", 2))).toBeVisible();
    await expect(would.getByText("search_pages")).toHaveCount(0);
  });

  test("name servers, tools and virtual servers only by the viewer's current permissions", async ({
    page,
  }) => {
    // The fake names everything, as an answer cached before a role changed would.
    await openStory(page, "routes-overview--audit-reader");
    const blocked = cardOf(page, questions.denied);
    await expect(
      blocked
        .getByRole("table", { name: "Blocked calls per tool" })
        .getByRole("link", { name: fixtureId("tol", 1) }),
    ).toBeVisible();
    await expect(blocked.getByText("Jira")).toHaveCount(0);
    const usage = cardOf(page, questions.usage);
    await expect(
      usage
        .getByRole("table", { name: "Calls per virtual server" })
        .getByRole("link", { name: fixtureId("vsr", 1) }),
    ).toBeVisible();
    await expect(usage.getByText("Support desk")).toHaveCount(0);
  });
});

test.describe("the overview's stops", () => {
  test("show only what the current permissions cover, whatever the answer holds", async ({ page }) => {
    // The fake answers every part, as a cached answer from before a role changed would.
    await openStory(page, "routes-overview--approver");
    const pending = cardOf(page, questions.pending);
    await expect(pending.getByText(/wait for your approval/u)).toBeVisible();
    await expect(pending.getByText(/re-identify/u)).toHaveCount(0);
    const stopped = cardOf(page, questions.stopped);
    await expect(stopped.getByText("1 server is blocked:")).toBeVisible();
    await expect(stopped.getByText(/Kill switches stop/u)).toHaveCount(0);
    await expect(stopped.getByRole("link", { name: "Open the kill switches" })).toHaveCount(0);
  });

  test("say what is stopped and open the kill switches", async ({ page }) => {
    await openStory(page, "routes-overview--overview");
    const stopped = cardOf(page, questions.stopped);
    await expect(stopped.getByText("Kill switches stop 0 servers, 1 tool and 0 people.")).toBeVisible();
    await expect(stopped.getByText("1 server is blocked:")).toBeVisible();
    // No reason is shown: it is free text and may name a person.
    await expect(stopped.getByText(/duplicate issues/u)).toHaveCount(0);

    await stopped.getByRole("link", { name: "Open the kill switches" }).click();

    await expect(page.getByRole("table", { name: "Stopped now" }).getByRole("row")).toHaveCount(2);
  });

  test("open the blocked servers", async ({ page }) => {
    await openStory(page, "routes-overview--overview");

    await cardOf(page, questions.stopped).getByRole("link", { name: "Open the blocked servers" }).click();

    await expect(page.getByRole("radio", { name: "Blocked" })).toHaveAttribute("aria-checked", "true");
    const rows = page.getByRole("table").getByRole("row");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(1)).toContainText("Legacy CRM");
    expect((await consoleLocationOf(page)).search).toEqual({ status: "blocked" });
  });

  test("explain an answer that could not be loaded and load it again", async ({ page }) => {
    await openStory(page, "routes-overview--gateway-down");
    const stopped = cardOf(page, questions.stopped);
    await expect(stopped.getByRole("alert")).toBeVisible();

    await page.evaluate(() => Reflect.set(window, "gatewayRecovered", true));
    await stopped.getByRole("button", { name: "Try again" }).click();

    await expect(stopped.getByText("Kill switches stop 0 servers, 1 tool and 0 people.")).toBeVisible();
  });
});

test.describe("the overview's counted period", () => {
  test("counts another period", async ({ page }) => {
    await openStory(page, "routes-overview--audit-reader");
    await expect(cardOf(page, questions.denied).getByText(/in the last 7 days\.$/u)).toBeVisible();

    await page.getByRole("radio", { name: "Last 24 hours" }).click();

    await expect(
      cardOf(page, questions.denied).getByText(/blocked .* in the last 24 hours\.$/u),
    ).toBeVisible();
    expect((await consoleLocationOf(page)).search).toEqual({ period: "24h" });
    const counted = (await denialRequests(page)).at(-1)!;
    const from = Date.parse(counted.searchParams.get("filter[from]")!);
    const to = Date.parse(counted.searchParams.get("filter[to]")!);
    expect(to - from).toBe(DAY);
  });

  test("counts the default period for one it does not offer", async ({ page }) => {
    await openStory(page, "routes-overview--unknown-period");

    await expect(page.getByRole("radio", { name: "Last 7 days" })).toHaveAttribute("aria-checked", "true");
    await expect(cardOf(page, questions.denied).getByText(/in the last 7 days\.$/u)).toBeVisible();
  });

  test("counts up to now again on request", async ({ page }) => {
    await openStory(page, "routes-overview--audit-reader");
    await expect(cardOf(page, questions.denied).getByText(/were blocked/u)).toBeVisible();
    await expect(page.getByText(/^Counted until /u)).toBeVisible();
    const [first] = await countedEnds(page);

    await page.getByRole("button", { name: "Count up to now" }).click();

    await expect.poll(() => countedEnds(page)).toHaveLength(2);
    expect((await countedEnds(page))[1]).toBeGreaterThan(first!);
  });

  test("counts up to now again when the viewer comes back, as a call is no event", async ({ page }) => {
    await openStory(page, "routes-overview--audit-reader");
    await expect(cardOf(page, questions.denied).getByText(/were blocked/u)).toBeVisible();
    const [first] = await countedEnds(page);

    await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));

    await expect.poll(async () => Math.max(...(await countedEnds(page)))).toBeGreaterThan(first!);
  });
});
