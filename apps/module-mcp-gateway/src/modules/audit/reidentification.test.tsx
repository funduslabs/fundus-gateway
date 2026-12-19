import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pseudonyms } from "../../../test/fixtures/constants/pseudonyms.ts";
import { testPrincipalId } from "../../../test/fixtures/constants/testPrincipalId.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { auditAnalyst } from "./constants/auditAnalyst.ts";
import { auditDataProtection } from "./constants/auditDataProtection.ts";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The gateway of a test. */
type Gateway = ReturnType<typeof fakeGateway>;

/** The analyst asks who is behind the pseudonym of a stopped call; returns the path of the request. */
async function requestAsAnalyst(gateway: Gateway): Promise<string> {
  const requester = await openConsole(`/audit?record=${fixtureId("aud", 4)}`, {
    permissions: auditAnalyst,
    fetch: gateway,
  });
  const panel = await screen.findByRole("dialog", { name: "Why was this blocked?" });
  fireEvent.click(within(panel).getByRole("button", { name: "Request re-identification" }));
  const reason = within(panel).getByRole("textbox", { name: /Why do you need to know/u });
  fireEvent.change(reason, { target: { value: "Too short." } });
  fireEvent.click(within(panel).getByRole("button", { name: "Send the request" }));
  expect(await within(panel).findByText("Write at least 20 characters.")).toBeDefined();
  fireEvent.change(reason, {
    target: { value: "Incident INC-4712: someone kept calling a stopped tool." },
  });
  fireEvent.click(within(panel).getByRole("button", { name: "Send the request" }));
  expect(await screen.findByText("Waiting for a second person")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  const requestPath = requester.router.state.location.pathname;
  expect(requestPath).toMatch(/^\/mcp-gateway\/audit\/reidentifications\/0193a000-0000-700a-/u);
  return requestPath;
}

/** A second person opens the request to decide from the inbox. */
async function openFromInbox(gateway: Gateway): Promise<void> {
  gateway.actAs(fixtureId("usr", 2));
  await openConsole("/audit/reidentifications", {
    permissions: auditDataProtection,
    principal: { id: fixtureId("usr", 2) },
    fetch: gateway,
  });
  const inbox = await screen.findByRole("table", { name: "Re-identification requests" });
  const toDecide = (
    await within(inbox).findAllByRole("link", { name: `Open the request for ${pseudonyms[2]}` })
  )
    .map((link) => link.closest("tr")!)
    .find((row) => within(row).queryByText("You can decide") !== null)!;
  fireEvent.click(within(toDecide).getByRole("link"));
}

/** The second person approves it with a comment, and never sees the identity. */
async function approveWithComment(): Promise<void> {
  fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
  const dialog = await screen.findByRole("dialog", { name: "Approve the re-identification" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
  expect(await within(dialog).findByText("Write a comment.")).toBeDefined();
  fireEvent.change(within(dialog).getByRole("textbox", { name: /Comment/u }), {
    target: { value: "Proportionate for the incident." },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(
    await screen.findByText("Only the requester can reveal the identity", { exact: false }),
  ).toBeDefined();
  expect(screen.queryByText("Ada Admin")).toBeNull();
}

/** The requester reveals it, once, in a view marked as re-identified. */
async function revealAsRequester(gateway: Gateway, requestPath: string): Promise<void> {
  gateway.actAs(testPrincipalId);
  await openConsole(requestPath.replace("/mcp-gateway", ""), { permissions: auditAnalyst, fetch: gateway });
  fireEvent.click(await screen.findByRole("button", { name: "Reveal the identity" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Reveal the identity now?" });
  fireEvent.click(within(confirm).getByRole("button", { name: "Reveal" }));
  expect(await screen.findByText("Re-identified view: this disclosure was recorded")).toBeDefined();
  expect(screen.getByText("Ada Admin")).toBeDefined();
  expect(screen.getByText(fixtureId("usr", 1))).toBeDefined();
}

describe("re-identification with four eyes", () => {
  it("is requested by one person, approved by a second, and revealed once to the requester", async () => {
    const gateway = fakeGateway();
    const requestPath = await requestAsAnalyst(gateway);
    cleanup();

    await openFromInbox(gateway);
    await approveWithComment();
    cleanup();

    await revealAsRequester(gateway, requestPath);
    cleanup();

    // Opened again, the identity is gone for good.
    await openConsole(requestPath.replace("/mcp-gateway", ""), { permissions: auditAnalyst, fetch: gateway });
    expect((await screen.findAllByText("Revealed")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Ada Admin")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reveal the identity" })).toBeNull();
  });
});
