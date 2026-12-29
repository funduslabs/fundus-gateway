import { existsSync, readdirSync, readFileSync } from "node:fs";
import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import { isPageSizeRefused } from "./fixtures/services/isPageSizeRefused.ts";
import { expectConsoleRecordingMarks } from "./support/expectConsoleRecordingMarks.ts";
import { expectSettledAccessible } from "./support/expectSettledAccessible.ts";
import { gatewayRequests } from "./support/storyPlatform.ts";
import { phoneProblems } from "./support/phoneProblems.ts";
import { touchingParts } from "./support/touchingParts.ts";

/** An entry of the built Storybook's index: a story or a docs page. */
interface IIndexEntry {
  readonly type: "story" | "docs";
  readonly id: string;
  readonly title: string;
}

/** A story of the console's routes: where it opens the console. */
interface IRouteStory {
  readonly parameters: { readonly route?: { readonly path: string } };
}

const index = JSON.parse(
  readFileSync(new URL("../storybook-static/index.json", import.meta.url), "utf8"),
) as { readonly entries: Record<string, IIndexEntry> };
const stories = Object.values(index.entries).filter((entry) => entry.type === "story");

// One test per story, independent of each other: spread them over the workers.
test.describe.configure({ mode: "parallel" });

// Every story shows its page's heading once the data has loaded, or the dialog it opens above it (such as a
// call's details), axe finds no violation, colour contrast included, and it asks for no page larger than the
// OpenAPI document of the service allows. A recording of the screen would leave only the console's fixed texts readable. No part of the page touches the one above it,
// and on a phone its tables and identifiers can be read.
for (const story of stories)
  test(`${story.id} renders accessibly`, async ({ page }) => {
    await openStory(page, story.id);
    await expect(page.getByRole("heading", { level: 1 }).or(page.getByRole("dialog")).first()).toBeVisible();
    await expectSettledAccessible(page);
    await expectConsoleRecordingMarks(page);
    expect(await touchingParts(page)).toEqual([]);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await phoneProblems(page)).toEqual([]);
    expect((await gatewayRequests(page)).filter(isPageSizeRefused).map(({ url }) => url)).toEqual([]);
  });

test("the stories open every route of the console", async ({ page }) => {
  await openStory(page, "routes-overview--overview");
  const paths = await page.evaluate(async () => {
    const preview = Reflect.get(window, "__STORYBOOK_PREVIEW__") as {
      storyStoreValue: { cacheAllCSFFiles(): Promise<void>; extract(): Record<string, IRouteStory> };
    };
    await preview.storyStoreValue.cacheAllCSFFiles();
    return Object.values(preview.storyStoreValue.extract()).flatMap(({ parameters }) =>
      parameters.route === undefined ? [] : [`/gateway${parameters.route.path}`],
    );
  });
  expect(paths).toContain("/gateway/servers");
  const uncovered = await page.evaluate(async (opened) => {
    const uncoveredRoutes = Reflect.get(window, "uncoveredConsoleRoutes") as (
      paths: string[],
    ) => Promise<string[]>;
    return uncoveredRoutes(opened);
  }, paths);
  expect(uncovered).toEqual([]);
});

test("the page sizes come from the OpenAPI document: the catalog answers at most 50, other lists 200", () => {
  const isRefused = (path: string) =>
    isPageSizeRefused({ method: "GET", url: `https://acme.example.com/api/gateway/v1/${path}` });
  expect(isRefused("catalog/virtual-servers?page[size]=50")).toBe(false);
  expect(isRefused("catalog/virtual-servers?page[size]=51")).toBe(true);
  expect(isRefused("servers/srv_1/tools?page[size]=200")).toBe(false);
  expect(isRefused("servers/srv_1/tools?page[size]=201")).toBe(true);
});

test("every route file has its stories next to it", () => {
  const routes = new URL("../src/routes/", import.meta.url);
  const files = readdirSync(routes).filter((file) => file.endsWith("Route.tsx"));
  expect(files).toContain("serversRoute.tsx");
  expect(
    files.filter((file) => !existsSync(new URL(file.replace(/\.tsx$/u, ".stories.tsx"), routes))),
  ).toEqual([]);
});
