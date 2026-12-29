import { expect, openStory, test } from "@fundusstack/module-sdk/playwright";
import { holdClosingDialogs } from "./support/holdClosingDialogs.ts";
import { expectToastTitles, gatewayRequests } from "./support/storyPlatform.ts";

/** Every dialog that switches something on or off: what opens it, its confirmation, and the opposite one. */
const switches = [
  {
    name: "blocking a server",
    story: "routes-server--approved",
    opener: { role: "button", name: "Block" },
    reason: "Leaked token.",
    confirm: "Block the server",
    opposite: "Unblock the server",
    toast: "Jira blocked",
  },
  {
    name: "observe mode",
    story: "routes-server-access--observed",
    opener: { role: "switch", name: "Observe mode" },
    reason: undefined,
    confirm: "Enforce",
    opposite: "Switch observe mode on",
    toast: "Confluence enforces its permissions",
  },
  {
    name: "the rule of the second person",
    story: "routes-settings--settings",
    opener: { role: "switch", name: "Nobody approves their own server" },
    reason: undefined,
    confirm: "Ask for a second person",
    opposite: "Switch the rule off",
    toast: "Servers need a second person now",
  },
] as const;

// The second click reaches the dialog while it closes, when the console knows the new state already.
for (const { name, story, opener, reason, confirm, opposite, toast } of switches)
  test(`the second click of a double click does not undo the first: ${name}`, async ({ page }) => {
    await openStory(page, story);
    await page.getByRole(opener.role, { name: opener.name, exact: true }).click();
    const dialog = page.getByRole("dialog").or(page.getByRole("alertdialog"));
    if (reason !== undefined) await dialog.getByLabel(/^Reason/u).fill(reason);
    const button = dialog.getByRole("button", { name: new RegExp(`^(${confirm}|${opposite})$`, "u") });
    await holdClosingDialogs(page);

    await button.click();
    await expectToastTitles(page).toEqual([toast]);
    await expect(button).toBeEnabled();
    await expect(dialog).toHaveAttribute("data-state", "closed");
    await button.click();

    await expect(button).toHaveText(confirm);
    // Nothing happens, so there is nothing to wait for: a second change would be sent within the click.
    await page.waitForTimeout(200);
    expect((await gatewayRequests(page)).filter((request) => request.method === "PATCH")).toHaveLength(1);
  });
