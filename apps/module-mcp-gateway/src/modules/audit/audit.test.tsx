import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { viewDirectory } from "../../constants/viewDirectory.ts";
import { fakeGateway } from "../../services/fakeGateway.ts";
import { fixtureId } from "../../services/fixtureId.ts";
import { gatewayFixtures } from "../../constants/gatewayFixtures.ts";
import { pseudonyms } from "../../constants/pseudonyms.ts";
import { testPrincipalId } from "../../constants/testPrincipalId.ts";
import { openConsole } from "../../services/openConsole.tsx";

/** A security analyst: reads the log, may re-identify, manages servers, and reads the directory. */
const analyst = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.manageServers,
  viewDirectory,
];

/** The second person: may read the log and re-identify, nothing else. */
const dataProtection = [permissions.readAudit, permissions.reidentifyAudit, viewDirectory];

/** The files the console handed the browser to save. */
let saved: Blob[] = [];

beforeEach(() => {
  saved = [];
  URL.createObjectURL = vi.fn<(blob: Blob) => string>((blob) => {
    saved.push(blob);
    return "blob:audit";
  });
  URL.revokeObjectURL = vi.fn<(url: string) => void>();
  // jsdom does not navigate; a download link is only clicked.
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The rows of the explorer's table, without its header. */
async function rows(): Promise<HTMLElement[]> {
  const table = await screen.findByRole("table", { name: "Calls through the gateway" });
  await waitFor(() => expect(within(table).queryAllByRole("row").length).toBeGreaterThan(1));
  return within(table).getAllByRole("row").slice(1);
}

describe("the audit explorer", () => {
  it("lists calls by pseudonym, filters the denials and explains why one was blocked", async () => {
    const gateway = fakeGateway();
    const { router } = await openConsole("/audit", { permissions: analyst, fetch: gateway });

    expect(await rows()).toHaveLength(7);
    // People are named by pseudonym only; the directory's names never appear.
    expect(screen.getAllByText(pseudonyms[0]).length).toBeGreaterThan(0);
    for (const name of ["Ben Builder", "Chris Requester", "Ada Admin"])
      expect(screen.queryByText(name)).toBeNull();
    // A service account keeps its name.
    expect(screen.getByText("Release bot")).toBeDefined();

    fireEvent.click(screen.getByRole("radio", { name: "Blocked" }));
    await waitFor(() => expect(router.state.location.search).toEqual({ decision: "denied" }));
    await waitFor(async () => expect(await rows()).toHaveLength(3));
    for (const row of await rows()) expect(within(row).getByText("Blocked")).toBeDefined();

    fireEvent.click(screen.getAllByRole("link", { name: /^Why the call at .* was blocked$/u })[0]!);
    const panel = await screen.findByRole("dialog", { name: "Why was this blocked?" });
    expect(within(panel).getByText("Blocked: permission missing")).toBeDefined();
    expect(within(panel).getByRole("heading", { name: "Next step" })).toBeDefined();
    expect(within(panel).getByRole("link", { name: "Open the server's access" }).getAttribute("href")).toBe(
      `/mcp-gateway/access/servers/${fixtureId("srv", 1)}`,
    );
    expect(router.state.location.search).toEqual({ decision: "denied", record: fixtureId("aud", 1) });

    // Only this caller's calls.
    fireEvent.click(within(panel).getByRole("button", { name: "Show only this caller's calls" }));
    await waitFor(() =>
      expect(router.state.location.search).toEqual({ decision: "denied", principal: pseudonyms[0] }),
    );
    await waitFor(async () => expect(await rows()).toHaveLength(1));
  });

  it("exports the filtered range as OCSF, and the export is recorded", async () => {
    const gateway = fakeGateway();
    const { test } = await openConsole("/audit?decision=denied", { permissions: analyst, fetch: gateway });
    await rows();

    fireEvent.click(screen.getByRole("button", { name: "Export OCSF" }));

    await waitFor(() =>
      expect(test.toasts.map((toast) => toast.title)).toContain(
        "Exported 3 calls as OCSF. The export was recorded.",
      ),
    );
    expect(gateway.exports).toHaveLength(1);
    expect(gateway.exports[0]!.format).toBe("ocsf");
    expect(gateway.exports[0]!.filter["filter[decision]"]).toBe("denied");
    expect(Date.parse(gateway.exports[0]!.filter["filter[from]"]!)).toBeLessThan(Date.now());
    const lines = (await saved[0]!.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    expect(lines.map((line) => [line["class_uid"], line["action"]])).toEqual([
      [6003, "Denied"],
      [6003, "Denied"],
      [6003, "Denied"],
    ]);
  });

  it("opens with the range and filters of a link, such as the would-be denials of a server", async () => {
    const to = new Date().toISOString();
    const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { test } = await openConsole(
      `/audit?decision=observed&server=${fixtureId("srv", 2)}&from=${from}&to=${to}`,
      { permissions: analyst, fetch: fakeGateway() },
    );

    expect(await rows()).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Custom" }).getAttribute("aria-checked")).toBe("true");
    const list = test.requests
      .map((request) => new URL(request.url))
      .find((url) => url.pathname.endsWith("/audit-records"));
    expect(list?.searchParams.get("filter[from]")).toBe(from);
    expect(list?.searchParams.get("filter[to]")).toBe(to);
    expect(list?.searchParams.get("filter[server]")).toBe(fixtureId("srv", 2));
  });

  it("exports as JSON only the calls that had ended", async () => {
    const gateway = fakeGateway();
    const { test } = await openConsole("/audit", { permissions: analyst, fetch: gateway });
    expect(await rows()).toHaveLength(7);

    fireEvent.click(screen.getByRole("button", { name: "Export JSON" }));

    await waitFor(() =>
      expect(test.toasts.map((toast) => toast.title)).toContain(
        "Exported 6 calls as JSON. The export was recorded.",
      ),
    );
    const lines = (await saved[0]!.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { id: string });
    expect(lines.map((line) => line.id)).not.toContain(fixtureId("aud", 7));
    // A preset range is bounded at both ends, so the file holds what its label names.
    expect(gateway.exports[0]!.filter["filter[to]"]).toBeDefined();
  });

  it("pages through a long range and back", async () => {
    const many = Array.from({ length: 55 }, (_, index) => ({
      ...gatewayFixtures.auditRecords[1]!,
      id: fixtureId("aud", 100 + index),
      startedAt: new Date(Date.now() - (300 + index) * 60 * 1000).toISOString(),
    }));
    await openConsole("/audit", {
      permissions: analyst,
      fetch: fakeGateway({ ...gatewayFixtures, auditRecords: [...gatewayFixtures.auditRecords, ...many] }),
    });
    expect(await rows()).toHaveLength(50);

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(async () => expect(await rows()).toHaveLength(12));
    expect(screen.getByRole("button", { name: "Next page" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    await waitFor(async () => expect(await rows()).toHaveLength(50));
  });

  it("shows newer calls when the viewer comes back, as a call is no event, but keeps a later page", async () => {
    const many = Array.from({ length: 55 }, (_, index) => ({
      ...gatewayFixtures.auditRecords[1]!,
      id: fixtureId("aud", 100 + index),
      startedAt: new Date(Date.now() - (300 + index) * 60 * 1000).toISOString(),
    }));
    const { test } = await openConsole("/audit", {
      permissions: analyst,
      fetch: fakeGateway({ ...gatewayFixtures, auditRecords: [...gatewayFixtures.auditRecords, ...many] }),
    });
    const ends = () =>
      test.requests
        .map((request) => new URL(request.url))
        .filter((url) => url.pathname.endsWith("/audit-records") && url.searchParams.has("filter[to]"))
        .map((url) => Date.parse(url.searchParams.get("filter[to]")!));
    expect(await rows()).toHaveLength(50);
    const first = ends()[0]!;
    await new Promise((resolve) => setTimeout(resolve, 5));

    act(() => void window.dispatchEvent(new Event("visibilitychange")));

    await waitFor(() => expect(Math.max(...ends())).toBeGreaterThan(first));
    expect(await rows()).toHaveLength(50);
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(async () => expect(await rows()).toHaveLength(12));
    const latest = Math.max(...ends());
    await new Promise((resolve) => setTimeout(resolve, 5));

    act(() => void window.dispatchEvent(new Event("visibilitychange")));

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(Math.max(...ends())).toBe(latest);
    expect(await rows()).toHaveLength(12);
  });

  it("gives the focus back to the call's link when its details close", async () => {
    await openConsole("/audit", { permissions: analyst, fetch: fakeGateway() });
    const [first] = await rows();
    const link = within(first!).getByRole("link");
    link.focus();
    fireEvent.click(link);
    const panel = await screen.findByRole("dialog");
    fireEvent.keyDown(panel, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement?.getAttribute("data-record")).toBe(fixtureId("aud", 7)),
    );
  });

  it("lets someone who only reads the log filter by a call's server and tool", async () => {
    // The lists of servers and virtual servers are empty for them, as the gateway answers (api.md rule 4).
    const { router } = await openConsole(`/audit?record=${fixtureId("aud", 1)}`, {
      permissions: [permissions.readAudit],
      fetch: fakeGateway({ ...gatewayFixtures, servers: [], tools: [], virtualServers: [] }),
    });
    const panel = await screen.findByRole("dialog", { name: "Why was this blocked?" });
    fireEvent.click(within(panel).getByRole("button", { name: "Only this tool" }));

    await waitFor(() =>
      expect(router.state.location.search).toEqual({
        server: fixtureId("srv", 1),
        tool: fixtureId("tol", 1),
      }),
    );
    await waitFor(async () => expect(await rows()).toHaveLength(2));
    // The filters show the chosen ids, which the session cannot name.
    expect(screen.getByRole("combobox", { name: "Server" }).textContent).toContain(fixtureId("srv", 1));
    expect(screen.getByRole("combobox", { name: "Tool" }).textContent).toContain(fixtureId("tol", 1));
  });

  it("refuses a malformed end of a custom range instead of widening it", async () => {
    await openConsole("/audit?range=custom&from=2026-12-01T00:00:00Z&to=2026-12-01T10:0x:00Z", {
      permissions: analyst,
      fetch: fakeGateway(),
    });

    // Both at the field and instead of the list.
    expect(
      await screen.findAllByText("The end of the range is not a valid time. Choose it again or clear it."),
    ).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Export OCSF" }).hasAttribute("disabled")).toBe(true);
    expect(screen.queryByRole("table", { name: "Calls through the gateway" })).toBeNull();
  });

  it("keeps a malformed range in the URL from breaking the page", async () => {
    await openConsole("/audit?range=constructor", { permissions: analyst, fetch: fakeGateway() });

    expect(await rows()).toHaveLength(7);
    expect(screen.getByRole("radio", { name: "Last 24 hours" }).getAttribute("aria-checked")).toBe("true");
  });

  it("offers no re-identification to someone who only reads the log", async () => {
    await openConsole(`/audit?record=${fixtureId("aud", 1)}`, {
      permissions: [permissions.readAudit],
      fetch: fakeGateway(),
    });

    const panel = await screen.findByRole("dialog", { name: "Why was this blocked?" });
    expect(within(panel).getByRole("button", { name: "Show only this caller's calls" })).toBeDefined();
    expect(within(panel).queryByRole("button", { name: "Request re-identification" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Re-identifications" })).toBeNull();
  });
});

describe("re-identification with four eyes", () => {
  it("is requested by one person, approved by a second, and revealed once to the requester", async () => {
    const gateway = fakeGateway();

    // The analyst asks who is behind the pseudonym of a stopped call.
    const requester = await openConsole(`/audit?record=${fixtureId("aud", 4)}`, {
      permissions: analyst,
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
    cleanup();

    // A second person decides it from the inbox, with a comment, and never sees the identity.
    gateway.actAs(fixtureId("usr", 2));
    await openConsole("/audit/reidentifications", {
      permissions: dataProtection,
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
    cleanup();

    // The requester reveals it, once, in a view marked as re-identified.
    gateway.actAs(testPrincipalId);
    await openConsole(requestPath.replace("/mcp-gateway", ""), { permissions: analyst, fetch: gateway });
    fireEvent.click(await screen.findByRole("button", { name: "Reveal the identity" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Reveal the identity now?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Reveal" }));
    expect(await screen.findByText("Re-identified view: this disclosure was recorded")).toBeDefined();
    expect(screen.getByText("Ada Admin")).toBeDefined();
    expect(screen.getByText(fixtureId("usr", 1))).toBeDefined();
    cleanup();

    // Opened again, the identity is gone for good.
    await openConsole(requestPath.replace("/mcp-gateway", ""), { permissions: analyst, fetch: gateway });
    expect((await screen.findAllByText("Revealed")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Ada Admin")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reveal the identity" })).toBeNull();
  });

  it("asks from a pseudonym, citing the calls of it the list shows", async () => {
    const gateway = fakeGateway();
    const { test } = await openConsole(`/audit?principal=${pseudonyms[1]}`, {
      permissions: analyst,
      fetch: gateway,
    });
    await rows();

    fireEvent.click(screen.getByRole("button", { name: "Request re-identification" }));
    const dialog = await screen.findByRole("dialog", { name: "Request re-identification" });
    expect(
      within(dialog).getByText("The request cites 3 calls of the pseudonym", { exact: false }),
    ).toBeDefined();
    fireEvent.change(within(dialog).getByRole("textbox"), {
      target: { value: "Incident INC-4713: repeated calls of a tool waiting for approval." },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send the request" }));
    expect(await screen.findByText("Waiting for a second person")).toBeDefined();
    const sent = test.requests.find((request) => request.method === "POST");
    expect(await sent?.clone().json()).toEqual({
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

  it("says when a request for the pseudonym already waits for a decision", async () => {
    await openConsole(`/audit?record=${fixtureId("aud", 1)}`, { permissions: analyst, fetch: fakeGateway() });
    const panel = await screen.findByRole("dialog", { name: "Why was this blocked?" });
    fireEvent.click(within(panel).getByRole("button", { name: "Request re-identification" }));
    fireEvent.change(within(panel).getByRole("textbox"), {
      target: { value: "Incident INC-4714: a second look at the same person." },
    });
    fireEvent.click(within(panel).getByRole("button", { name: "Send the request" }));

    expect((await within(panel).findByRole("alert")).textContent).toContain(
      "A request for this pseudonym already waits for a decision.",
    );
  });

  it("keeps the identity out of every cache and drops it on another request", async () => {
    const { queryClient, router } = await openConsole(`/audit/reidentifications/${fixtureId("rid", 2)}`, {
      permissions: analyst,
      fetch: fakeGateway(),
    });
    const seen: unknown[] = [];
    queryClient.getMutationCache().subscribe((event) => seen.push(event.mutation?.state.data));
    fireEvent.click(await screen.findByRole("button", { name: "Reveal the identity" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reveal" }));
    expect(await screen.findByText("Re-identified view: this disclosure was recorded")).toBeDefined();
    expect(screen.getByText(fixtureId("usr", 7))).toBeDefined();
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Identity (re-identified)"));
    const cached = JSON.stringify([
      seen,
      queryClient
        .getMutationCache()
        .getAll()
        .map((mutation) => mutation.state.data),
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
    ]);
    expect(cached).not.toContain(fixtureId("usr", 7));

    await router.navigate({ to: `/mcp-gateway/audit/reidentifications/${fixtureId("rid", 3)}` });
    expect(await screen.findByText("The second person rejected the request", { exact: false })).toBeDefined();
    expect(screen.queryByText("Re-identified view: this disclosure was recorded")).toBeNull();
    expect(screen.queryByText(fixtureId("usr", 7))).toBeNull();
  });

  it("reveals nothing once the window has passed", async () => {
    await openConsole(`/audit/reidentifications/${fixtureId("rid", 4)}`, {
      permissions: analyst,
      fetch: fakeGateway(),
    });
    fireEvent.click(await screen.findByRole("button", { name: "Reveal the identity" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reveal" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "The time to reveal the identity has passed.",
    );
    expect(screen.queryByText("Re-identified view: this disclosure was recorded")).toBeNull();
  });

  it("keeps the re-identifications from someone who only reads the log", async () => {
    const { test } = await openConsole("/audit/reidentifications", { permissions: [permissions.readAudit] });

    expect(await screen.findByText("You cannot open this area")).toBeDefined();
    expect(test.requests).toEqual([]);
  });
});
