import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import module from "../src/module.ts";
import { expectConsoleRecordingMarks } from "./support/expectConsoleRecordingMarks.ts";

/** The mark of a fixed text, which a recording leaves readable. */
const FIXED_TEXT = '[data-recording="fixed-text"]';

/** The mark of a part a recording leaves out. */
const NEVER_RECORDED = '[data-recording="never-record"]';

/**
 * The fixed texts inside `selector` that are texts of the console.
 * @param page The test's page, with a story open.
 * @param selector The part of the page.
 * @returns The texts.
 */
async function readableIn(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).locator(FIXED_TEXT).allTextContents();
}

test("the console says that it marks its fixed texts and what is never recorded", () => {
  expect(module.hasRecordingMarks).toBe(true);
});

test("a page leaves its fixed texts readable and masks the names", async ({ page }) => {
  await openStory(page, "routes-servers--servers");
  await expect(page.getByRole("link", { name: "Jira" })).toBeVisible();

  const readable = await readableIn(page, "body");
  expect(readable).toContain("Servers");
  expect(readable).not.toContain("Jira");
});

test("the registration of a server is the page that is never recorded", async ({ page }) => {
  await openStory(page, "routes-register-server--register-server");

  expect(
    await page.evaluate(() => (Reflect.get(window, "neverRecordedRoutes") as () => Promise<string[]>)()),
  ).toEqual(["/gateway/servers/new"]);
});

for (const story of ["with-platform-secret", "with-o-auth-client"])
  test(`the credentials of a server are never recorded: ${story}`, async ({ page }) => {
    await openStory(page, `routes-server--${story}`);
    await page.getByRole("tab", { name: "Credentials" }).click();

    const panel = page.getByRole("tabpanel", { name: "Credentials" });
    await expect(panel.getByRole("heading").first()).toBeVisible();
    const outside = await panel.evaluate(
      (element, mark) =>
        [...element.querySelectorAll("input, button, h2, h3, code")].filter(
          (part) => part.closest(mark) === null,
        ).length,
      NEVER_RECORDED,
    );
    expect(outside).toBe(0);
    await expectConsoleRecordingMarks(page);
  });

test("a call of the audit log is masked with all of its content", async ({ page }) => {
  await openStory(page, "routes-audit--blocked-call");
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();

  expect(await panel.locator(FIXED_TEXT).allTextContents()).toEqual([]);
});

for (const story of ["reidentifications--reidentifications", "reidentification--approved"])
  test(`a page for re-identification is masked with all of its content: ${story}`, async ({ page }) => {
    await openStory(page, `routes-${story}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(FIXED_TEXT)).toHaveCount(0);
  });
