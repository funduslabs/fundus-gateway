import { expectRecordingMarks } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import de from "../../src/locales/de/translation.json" with { type: "json" };
import en from "../../src/locales/en/translation.json" with { type: "json" };
import { apiValues } from "../fixtures/constants/apiValues.ts";

/**
 * Expects that a recording of the screen would leave only fixed texts of
 * the console readable on the page as it is now, and no value of the API.
 * @param page The test's page, with a story open.
 */
export async function expectConsoleRecordingMarks(page: Page): Promise<void> {
  await expectRecordingMarks(page, { translations: [en, de], values: apiValues });
}
