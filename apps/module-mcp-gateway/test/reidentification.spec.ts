import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import type { Page } from "playwright/test";
import { pseudonyms } from "./fixtures/constants/pseudonyms.ts";
import { fixtureId } from "./fixtures/services/fixtureId.ts";
import { consoleLocationOf, gatewayRequests } from "./support/storyPlatform.ts";

/** What the re-identified view says above the identity. */
const REIDENTIFIED = "Re-identified view: this disclosure was recorded";

/**
 * Reveals the identity of the open request and confirms it.
 * @param page The test's page, with a request open.
 */
async function reveal(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Reveal the identity" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Reveal the identity now?" });
  await confirm.getByRole("button", { name: "Reveal" }).click();
}

test.describe("re-identification with four eyes", () => {
  test("is requested from a call by one person, who may not approve it", async ({ page }) => {
    await openStory(page, "routes-audit--stopped-call");
    const panel = page.getByRole("dialog", { name: "Why was this blocked?" });
    await panel.getByRole("button", { name: "Request re-identification" }).click();
    const reason = panel.getByRole("textbox", { name: /Why do you need to know/u });
    await reason.fill("Too short.");
    await panel.getByRole("button", { name: "Send the request" }).click();
    await expect(panel.getByText("Write at least 20 characters.")).toBeVisible();
    await reason.fill("Incident INC-4712: someone kept calling a stopped tool.");
    await panel.getByRole("button", { name: "Send the request" }).click();

    await expect(page.getByText("Waiting for a second person")).toBeVisible();
    await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
    expect((await consoleLocationOf(page)).pathname).toMatch(
      /^\/mcp-gateway\/audit\/reidentifications\/0193a000-0000-700a-/u,
    );
  });

  test("is approved by a second person with a comment, who never sees the identity", async ({ page }) => {
    await openStory(page, "routes-reidentifications--second-person");
    const inbox = page.getByRole("table", { name: "Re-identification requests" });
    await inbox
      .getByRole("row")
      .filter({ hasText: "You can decide" })
      .getByRole("link", { name: `Open the request for ${pseudonyms[0]}` })
      .click();

    await page.getByRole("button", { name: "Approve" }).click();
    const dialog = page.getByRole("dialog", { name: "Approve the re-identification" });
    await dialog.getByRole("button", { name: "Approve" }).click();
    await expect(dialog.getByText("Write a comment.")).toBeVisible();
    await dialog.getByRole("textbox", { name: /Comment/u }).fill("Proportionate for the incident.");
    await dialog.getByRole("button", { name: "Approve" }).click();

    await expect(dialog).toHaveCount(0);
    await expect(page.getByText("Only the requester can reveal the identity")).toBeVisible();
    await expect(page.getByText(REIDENTIFIED)).toHaveCount(0);
    await expect(page.getByText("Ada Admin")).toHaveCount(0);
  });

  test("is revealed once to the requester, and the identity is gone on another request", async ({ page }) => {
    await openStory(page, "routes-reidentification--approved");
    await reveal(page);

    await expect(page.getByText(REIDENTIFIED)).toBeVisible();
    await expect(page.getByText(fixtureId("usr", 7))).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.textContent))
      .toBe("Identity (re-identified)");

    // Another request drops the identity, and so does opening this one again.
    await page.getByRole("link", { name: "Re-identifications" }).first().click();
    const inbox = page.getByRole("table", { name: "Re-identification requests" });
    await inbox
      .getByRole("link", { name: `Open the request for ${pseudonyms[2]}` })
      .first()
      .click();
    await expect(page.getByText(REIDENTIFIED)).toHaveCount(0);
    await expect(page.getByText(fixtureId("usr", 7))).toHaveCount(0);
    await page.getByRole("link", { name: "Re-identifications" }).first().click();
    await page.getByRole("radio", { name: "Done" }).click();
    await inbox.getByRole("link", { name: `Open the request for ${pseudonyms[1]}` }).click();
    await expect(page.getByText("Revealed").first()).toBeVisible();
    await expect(page.getByText(REIDENTIFIED)).toHaveCount(0);
    await expect(page.getByText(fixtureId("usr", 7))).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reveal the identity" })).toHaveCount(0);
  });

  test("reveals nothing once the window has passed", async ({ page }) => {
    await openStory(page, "routes-reidentification--expired");
    await reveal(page);

    await expect(page.getByRole("alert")).toContainText("The time to reveal the identity has passed.");
    await expect(page.getByText(REIDENTIFIED)).toHaveCount(0);
  });
});

test.describe("re-identification from a pseudonym", () => {
  test("asks from a pseudonym, citing the calls of it the list shows", async ({ page }) => {
    await openStory(page, "routes-audit--pseudonym");
    await expect(page.getByRole("table", { name: "Calls through the gateway" }).getByRole("row")).toHaveCount(
      4,
    );

    await page.getByRole("button", { name: "Request re-identification" }).click();
    const dialog = page.getByRole("dialog", { name: "Request re-identification" });
    await expect(dialog.getByText("The request cites 3 calls of the pseudonym")).toBeVisible();
    await dialog
      .getByRole("textbox")
      .fill("Incident INC-4713: repeated calls of a tool waiting for approval.");
    await dialog.getByRole("button", { name: "Send the request" }).click();

    await expect(page.getByText("Waiting for a second person")).toBeVisible();
    const sent = (await gatewayRequests(page)).find((request) => request.method === "POST");
    expect(sent?.body).toEqual({
      data: {
        type: "reidentifications",
        attributes: { reason: "Incident INC-4713: repeated calls of a tool waiting for approval." },
        relationships: {
          auditRecords: {
            data: [
              { type: "audit-records", id: fixtureId("aud", 7) },
              { type: "audit-records", id: fixtureId("aud", 2) },
              { type: "audit-records", id: fixtureId("aud", 6) },
            ],
          },
        },
      },
    });
  });

  test("says when a request for the pseudonym already waits for a decision", async ({ page }) => {
    await openStory(page, "routes-audit--blocked-call");
    const panel = page.getByRole("dialog", { name: "Why was this blocked?" });
    await panel.getByRole("button", { name: "Request re-identification" }).click();
    await panel.getByRole("textbox").fill("Incident INC-4714: a second look at the same person.");
    await panel.getByRole("button", { name: "Send the request" }).click();

    await expect(panel.getByRole("alert")).toContainText(
      "A request for this pseudonym already waits for a decision.",
    );
  });
});

test.describe("the re-identifications for someone who only reads the log", () => {
  test("keeps the re-identifications from someone who only reads the log", async ({ page }) => {
    await openStory(page, "routes-reidentifications--auditor");

    await expect(page.getByText("You cannot open this area")).toBeVisible();
    expect(await gatewayRequests(page)).toEqual([]);
  });
});
