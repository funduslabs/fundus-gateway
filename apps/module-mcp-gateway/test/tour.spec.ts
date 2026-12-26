import {
  PERMISSIONS,
  SLUG,
  TOUR_STEPS,
  type ITourFocus,
  type ITourStep,
} from "@fundusstack/mcp-gateway-contracts";
import { platformTours } from "@fundusstack/module-sdk";
import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import { createTestPlatform, type ITestPlatform } from "@fundusstack/module-sdk/testing";
import type { Locator, Page } from "playwright/test";
import de from "../src/locales/de/translation.json" with { type: "json" };
import en from "../src/locales/en/translation.json" with { type: "json" };
import type { FakeGateway } from "./fixtures/interfaces/FakeGateway.ts";
import { expectSettledAccessible } from "./support/expectSettledAccessible.ts";
import { consoleLocationOf, expectToastTitles, gatewayRequests } from "./support/storyPlatform.ts";

const { tour: texts } = en;

/** Where each step leads, below `/mcp-gateway`. */
const PATHS: Readonly<Record<ITourStep, string>> = {
  overview: "",
  servers: "/servers",
  approvals: "/approvals",
  bundles: "/virtual-servers",
  access: "/access",
  blocked: "/servers",
  stopped: "/kill-switches",
  observed: "/access",
  pseudonyms: "/audit",
  denied: "/audit",
  reidentifications: "/audit/reidentifications",
  call: "/catalog",
  proof: "/audit",
};

/** The tour's card. */
function cardOf(page: Page): Locator {
  return page.getByRole("region", { name: texts.label });
}

/** A button of the tour's card. */
function buttonOf(page: Page, name: string): Locator {
  return cardOf(page).getByRole("button", { name, exact: true });
}

/** The heading of the tour's card. */
function headingOf(page: Page): Locator {
  return cardOf(page).getByRole("heading", { level: 2 });
}

/** Expects the card at a step, its page behind it and the focus at its heading. */
async function expectAt(page: Page, step: ITourStep, options = { isFocused: true }): Promise<void> {
  await expect(headingOf(page)).toHaveText(texts.steps[step].title);
  await expect
    .poll(async () => (await consoleLocationOf(page)).pathname.replace(/\/$/u, ""))
    .toBe(`/mcp-gateway${PATHS[step]}`);
  if (options.isFocused) await expect(headingOf(page).locator("[tabindex]")).toBeFocused();
}

/** What the console stored about the tour, in order. */
async function storedPlaces(page: Page): Promise<unknown[]> {
  const requests = await gatewayRequests(page);
  return requests
    .filter(({ method, url }) => method === "PATCH" && url.endsWith("/me/tour"))
    .map(({ body }) => (body as { data: { attributes: unknown } }).data.attributes);
}

/** Starts the tour with a focus from the first card. */
async function start(page: Page, focus: ITourFocus): Promise<void> {
  await openStory(page, "tour-tour--start");
  await cardOf(page).getByRole("radio", { name: texts.start.focus[focus].title }).click();
  await buttonOf(page, texts.start.begin).click();
}

/**
 * The tours a host with a new platform gets from the module configuration.
 * @param isTourOffered What the build says about the tour.
 * @returns What it says about each.
 */
async function offeredTours(isTourOffered: boolean): Promise<unknown[]> {
  globalThis.isTourOffered = isTourOffered;
  // A copy of its own: the module configuration reads the constant once.
  const file = new URL(`../src/module.ts?tour=${isTourOffered}`, import.meta.url).href;
  const { default: module } = (await import(file)) as { default: Parameters<ITestPlatform["register"]>[0] };
  const platform = createTestPlatform({ module: { slug: SLUG }, permissions: [PERMISSIONS.use] });
  expect(await platform.register(module)).toMatchObject({ isOk: true });
  return platform.registry.resolve(platformTours).map(({ meta }) => meta);
}

test("the host gets the tour to offer, only from the build that has it", async () => {
  expect(await offeredTours(true)).toMatchObject([
    { title: { en: "Tour of the MCP gateway" }, path: "/", action: "start-tour" },
  ]);
  expect(await offeredTours(false)).toEqual([]);
});

for (const focus of Object.keys(TOUR_STEPS) as ITourFocus[])
  test(`the tour "${focus}" leads through its pages to the own call and the end`, async ({ page }) => {
    const steps = TOUR_STEPS[focus];
    await start(page, focus);

    for (const [index, step] of steps.entries()) {
      await expectAt(page, step);
      await expect(cardOf(page)).toContainText(`Step ${index + 1} of ${steps.length}`);
      if (step === "call") {
        await buttonOf(page, texts.steps.call.inBrowser).click();
        await expect(cardOf(page)).toContainText(texts.steps.call.answered);
        await expect(cardOf(page)).toContainText("Holthaus");
      }
      if (step === "proof") {
        await expect(cardOf(page)).toContainText(texts.steps.proof.text);
        const newest = page.getByRole("table").getByRole("row").nth(1);
        await expect(newest).toContainText("Console");
        await expect(newest).toContainText("Observed");
      }
      await buttonOf(page, step === "proof" ? texts.finish : texts.next).click();
    }

    await expect(headingOf(page)).toHaveText(texts.finished.title);
    await expect(cardOf(page).getByRole("link", { name: texts.finished.invite })).toHaveAttribute(
      "href",
      /\/organization\/users\?action=invite$/u,
    );
    await expect(cardOf(page).getByRole("link", { name: texts.finished.talk })).toHaveAttribute(
      "href",
      "https://example.com/contact",
    );
    const places = await storedPlaces(page);
    expect(places[0]).toEqual({ status: "running", focus, step: steps[0], call: "none" });
    expect(places).toContainEqual({ status: "running", focus, step: "call", call: "browser" });
    expect(places.at(-1)).toEqual({ status: "finished", focus, step: "proof", call: "browser" });

    await buttonOf(page, texts.finished.explore).click();
    await expect(cardOf(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });

test("the first card asks everybody the same, with the general tour preselected", async ({ page }) => {
  await openStory(page, "tour-tour--start");

  await expect(headingOf(page)).toHaveText(texts.start.title);
  await expect(cardOf(page).getByRole("radio")).toHaveCount(4);
  await expect(cardOf(page).getByRole("radio", { name: texts.start.focus.general.title })).toBeChecked();
  // The action is used up, so a reload does not ask again.
  await expect.poll(async () => (await consoleLocationOf(page)).search).toEqual({});

  await buttonOf(page, texts.start.notNow).click();
  await expect(cardOf(page)).toHaveCount(0);
  expect(await storedPlaces(page)).toEqual([]);
});

test("nothing is shown to whoever did not ask for the tour", async ({ page }) => {
  await openStory(page, "tour-tour--not-asked");

  await expect(page.getByRole("heading", { level: 1, name: "Overview" })).toBeVisible();
  // The overview has read its answers, and the tour, which is asked for first, too.
  await expect.poll(async () => (await gatewayRequests(page)).length).toBeGreaterThan(3);
  await expect(cardOf(page)).toHaveCount(0);
});

test("the tour can be left, continued where it was, and started again with another focus", async ({
  page,
}) => {
  await openStory(page, "tour-tour--approvals");
  await buttonOf(page, texts.next).click();
  await expectAt(page, "stopped");

  await buttonOf(page, texts.leave).click();
  await expect(cardOf(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expectToastTitles(page).toEqual([texts.left]);

  await page.evaluate(async () =>
    (Reflect.get(window, "consoleNavigate") as (path: string) => Promise<void>)("/settings"),
  );
  await expect(cardOf(page)).toHaveCount(0);
  await page.evaluate(async () =>
    (Reflect.get(window, "consoleStart") as (action: string) => Promise<void>)("start-tour"),
  );
  await expect(cardOf(page)).toContainText(`You stopped at step 3 of 5: “${texts.steps.stopped.title}”.`);
  await buttonOf(page, texts.resume.continue).click();
  await expectAt(page, "stopped");

  await buttonOf(page, texts.leave).click();
  await expect(cardOf(page)).toHaveCount(0);
  await page.evaluate(async () =>
    (Reflect.get(window, "consoleStart") as (action: string) => Promise<void>)("start-tour"),
  );
  await buttonOf(page, texts.resume.restart).click();
  await cardOf(page).getByRole("radio", { name: texts.start.focus.compliance.title }).click();
  await buttonOf(page, texts.start.begin).click();
  await expectAt(page, "pseudonyms");
});

test("starting the tour while it runs neither loses the place nor opens it twice", async ({ page }) => {
  await openStory(page, "tour-tour--stopped");
  await expect(headingOf(page)).toHaveText(texts.steps.stopped.title);

  await page.evaluate(async () =>
    (Reflect.get(window, "consoleStart") as (action: string) => Promise<void>)("start-tour"),
  );

  await expect.poll(async () => (await consoleLocationOf(page)).search).toEqual({});
  await expect(cardOf(page)).toHaveCount(1);
  await expect(headingOf(page)).toHaveText(texts.steps.stopped.title);
  expect(await storedPlaces(page)).toEqual([]);
});

test("back goes to the step before, and a reload keeps the step without moving anybody", async ({ page }) => {
  await openStory(page, "tour-tour--stopped");
  await buttonOf(page, texts.back).click();
  await expectAt(page, "approvals");
  await buttonOf(page, texts.back).click();
  await expectAt(page, "overview");
  await expect(buttonOf(page, texts.back)).toBeDisabled();

  await openStory(page, "tour-tour--on-another-page");
  await expect(headingOf(page)).toHaveText(texts.steps.overview.title);
  expect((await consoleLocationOf(page)).pathname).toBe("/mcp-gateway/settings");
  await expect(headingOf(page).locator("[tabindex]")).not.toBeFocused();
  await buttonOf(page, texts.openPage).click();
  await expectAt(page, "overview", { isFocused: false });
  await expect(buttonOf(page, texts.openPage)).toHaveCount(0);
});

test("approving the waiting server completes the step by itself", async ({ page }) => {
  await openStory(page, "tour-tour--approvals");
  await expect(cardOf(page)).toContainText(texts.steps.approvals.task);

  const request = page.getByRole("row").filter({ hasText: "Ticket archive" });
  await request.getByRole("link", { name: "Approve the server" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Ticket archive/u })).toBeVisible();
  // The page of the request belongs to the step.
  await expect(buttonOf(page, texts.openPage)).toHaveCount(0);
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Approve", exact: true }).click();

  await expect(cardOf(page).getByRole("status")).toHaveText(texts.steps.approvals.done);
});

const CHANGED = [
  ["approvals-decided", texts.steps.approvals.done, texts.steps.approvals.task],
  ["nothing-stopped", texts.steps.stopped.changed, texts.steps.stopped.text],
  ["nothing-blocked", texts.steps.blocked.changed, texts.steps.blocked.text],
  ["nothing-observed", texts.steps.observed.changed, texts.steps.observed.text],
  ["reidentifications-decided", texts.steps.reidentifications.done, texts.steps.reidentifications.task],
  ["call-without-example", texts.steps.call.changed, texts.steps.call.text],
  ["proof-without-call", texts.steps.proof.changed, texts.steps.proof.text],
] as const;

for (const [story, shown, hidden] of CHANGED)
  test(`${story}: the step explains instead of waiting, and the tour goes on`, async ({ page }) => {
    await openStory(page, `tour-tour--${story}`);

    await expect(cardOf(page)).toContainText(shown);
    await expect(cardOf(page)).not.toContainText(hidden);
    await expect(
      cardOf(page).getByRole("button", { name: new RegExp(`^(${texts.next}|${texts.finish})$`, "u") }),
    ).toBeEnabled();
  });

test("the last step without a call does not claim one in its heading", async ({ page }) => {
  await openStory(page, "tour-tour--proof-without-call");
  await expect(headingOf(page)).toHaveText(texts.steps.proof.changedTitle);

  await openStory(page, "tour-tour--proof");
  await expect(headingOf(page)).toHaveText(texts.steps.proof.title);
});

test("the call of an own client is noticed by itself, without taking the focus", async ({ page }) => {
  await openStory(page, "tour-tour--call");
  await expect(cardOf(page)).toContainText(texts.steps.call.waiting);
  // The setup page is part of the step.
  await cardOf(page).getByRole("link", { name: texts.steps.call.setUp }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Customer cases" })).toBeVisible();
  await expect(buttonOf(page, texts.openPage)).toHaveCount(0);
  await expect
    .poll(
      async () => (await gatewayRequests(page)).filter(({ url }) => url.includes("/audit-records?")).length,
    )
    .toBeGreaterThan(0);
  const url = page.getByRole("textbox").first();
  await url.focus();

  await page.evaluate(() => (Reflect.get(window, "tourGateway") as FakeGateway).receiveClientCall());

  await expect(cardOf(page).getByRole("status")).toHaveText(texts.steps.call.arrived, { timeout: 10_000 });
  await expect(url).toBeFocused();
  expect(await storedPlaces(page)).toEqual([
    { status: "running", focus: "general", step: "call", call: "client" },
  ]);
});

test("the call from the browser is an ordinary MCP call without any credential of its own", async ({
  page,
}) => {
  await openStory(page, "tour-tour--call");
  await buttonOf(page, texts.steps.call.inBrowser).click();
  await expect(cardOf(page).getByRole("status")).toHaveText(texts.steps.call.answered);

  const call = (await gatewayRequests(page)).find(({ url }) => url.endsWith("/mcp/customer-cases"));
  expect(call?.method).toBe("POST");
  expect(call?.headers).toMatchObject({
    accept: "application/json, text/event-stream",
    "content-type": "application/json",
    "mcp-protocol-version": "2026-07-28",
    "mcp-method": "tools/call",
    "mcp-name": "tickets__get_ticket",
  });
  expect(call?.headers).not.toHaveProperty("authorization");
  expect(call?.body).toMatchObject({
    jsonrpc: "2.0",
    method: "tools/call",
    params: { name: "tickets__get_ticket", arguments: { ticketId: "T-2041" } },
  });
});

test("a catalog that cannot be read promises no button, and trying again brings both ways", async ({
  page,
}) => {
  await openStory(page, "tour-tour--call-unavailable");
  const { unavailable, text, inBrowser, setUp } = texts.steps.call;
  await expect(cardOf(page).getByRole("alert")).toHaveText(unavailable, { timeout: 15_000 });
  await expect(cardOf(page)).not.toContainText(text);
  await expect(buttonOf(page, inBrowser)).toHaveCount(0);
  await expect(buttonOf(page, texts.next)).toBeEnabled();

  await page.evaluate(() => Reflect.set(window, "gatewayRecovered", true));
  await buttonOf(page, texts.retry).click();

  await expect(buttonOf(page, inBrowser)).toBeVisible();
  await expect(cardOf(page).getByRole("link", { name: setUp })).toBeVisible();
  await expect(cardOf(page)).toContainText(text);
});

test("a refused call says so and does not count as the own call", async ({ page }) => {
  await openStory(page, "tour-tour--call-refused");
  await buttonOf(page, texts.steps.call.inBrowser).click();

  await expect(cardOf(page).getByRole("status")).toHaveText(texts.steps.call.refused);
  expect(await storedPlaces(page)).toEqual([]);
});

test("whoever may only use the catalog is shown the steps they may see", async ({ page }) => {
  await openStory(page, "tour-tour--start-without-rights");
  await buttonOf(page, texts.start.begin).click();
  await expectAt(page, "overview");
  await expect(cardOf(page)).toContainText("Step 1 of 2");
  await buttonOf(page, texts.next).click();
  await expectAt(page, "call");
  // Without the audit log no call of a client can be noticed, so the tour does not promise it.
  await expect(buttonOf(page, texts.steps.call.inBrowser)).toBeVisible();
  await expect(cardOf(page)).not.toContainText(texts.steps.call.waiting);
  await buttonOf(page, texts.finish).click();

  await expect(headingOf(page)).toHaveText(texts.finished.title);
  await expect(cardOf(page).getByRole("link", { name: texts.finished.invite })).toHaveCount(0);
});

test("a tour that cannot be read says so, and one that cannot be stored stays where it is", async ({
  page,
}) => {
  await openStory(page, "tour-tour--gateway-down");
  await expect(cardOf(page)).toContainText(texts.loadFailed, { timeout: 15_000 });
  await page.evaluate(() => Reflect.set(window, "gatewayRecovered", true));
  await buttonOf(page, texts.retry).click();
  await expect(headingOf(page)).toHaveText(texts.steps.overview.title);

  await page.evaluate(() => Reflect.set(window, "gatewayRecovered", false));
  await buttonOf(page, texts.next).click();
  await expect(cardOf(page).getByRole("alert")).toHaveText(texts.saveFailed);
  await expect(headingOf(page)).toHaveText(texts.steps.overview.title);
  await page.evaluate(() => Reflect.set(window, "gatewayRecovered", true));
  await buttonOf(page, texts.next).click();
  await expectAt(page, "approvals");
});

test("the whole tour works by keyboard: the focus starts at each step's heading", async ({ page }) => {
  await openStory(page, "tour-tour--start");
  await expect(headingOf(page).locator("[tabindex]")).toBeFocused();
  await page.keyboard.press("Tab");
  // Held for a moment, as a person does: the radio group selects while the key is down.
  await page.keyboard.press("ArrowDown", { delay: 100 });
  await expect(cardOf(page).getByRole("radio", { name: texts.start.focus.architecture.title })).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expectAt(page, "servers");

  // Leave, then Back (disabled at the first step), then Next.
  await page.keyboard.press("Tab");
  await expect(buttonOf(page, texts.leave)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(buttonOf(page, texts.next)).toBeFocused();
  await page.keyboard.press("Enter");
  await expectAt(page, "approvals");
});

test("on a phone the card covers nothing, fits and stays accessible", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const story of ["start", "step-in-german", "call", "resume"]) {
    await openStory(page, `tour-tour--${story}`);
    const card = page.getByRole("region", { name: new RegExp(`^(${texts.label}|${de.tour.label})$`, "u") });
    await expect(card).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const [box, heading] = await Promise.all([
      card.boundingBox(),
      page.getByRole("heading", { level: 1 }).first().boundingBox(),
    ]);
    // In the flow of the page: it ends before the page's heading begins, and is no wider than the screen.
    expect(box!.y + box!.height).toBeLessThanOrEqual(heading!.y);
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
    const inner = await card.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(inner).toBeLessThanOrEqual(0);
    await expectSettledAccessible(page);
  }
});
