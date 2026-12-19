import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gatewayFixtures } from "../../../test/fixtures/constants/gatewayFixtures.ts";
import { pseudonyms } from "../../../test/fixtures/constants/pseudonyms.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { auditAnalyst } from "./constants/auditAnalyst.ts";
import { auditRows } from "./services/auditRows.ts";
import { manyAuditRecords } from "./services/manyAuditRecords.ts";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Filters the list to the denials and opens why the first was blocked, then shows only its caller's calls. */
async function explainFirstDenial(router: Awaited<ReturnType<typeof openConsole>>["router"]): Promise<void> {
  fireEvent.click(screen.getByRole("radio", { name: "Blocked" }));
  await waitFor(() => expect(router.state.location.search).toEqual({ decision: "denied" }));
  await waitFor(async () => expect(await auditRows()).toHaveLength(3));
  for (const row of await auditRows()) expect(within(row).getByText("Blocked")).toBeDefined();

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
  await waitFor(async () => expect(await auditRows()).toHaveLength(1));
}

/** The ends of the ranges the list asked for so far. */
function rangeEnds(test: Awaited<ReturnType<typeof openConsole>>["test"]): number[] {
  return test.requests
    .map((request) => new URL(request.url))
    .filter((url) => url.pathname.endsWith("/audit-records") && url.searchParams.has("filter[to]"))
    .map((url) => Date.parse(url.searchParams.get("filter[to]")!));
}

/** The viewer leaves the page and comes back to it. */
async function comeBack(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 5));
  act(() => void window.dispatchEvent(new Event("visibilitychange")));
}

describe("the audit explorer", () => {
  it("lists calls by pseudonym, filters the denials and explains why one was blocked", async () => {
    const gateway = fakeGateway();
    const { router } = await openConsole("/audit", { permissions: auditAnalyst, fetch: gateway });

    expect(await auditRows()).toHaveLength(7);
    // People are named by pseudonym only; the directory's names never appear.
    expect(screen.getAllByText(pseudonyms[0]).length).toBeGreaterThan(0);
    for (const name of ["Ben Builder", "Chris Requester", "Ada Admin"])
      expect(screen.queryByText(name)).toBeNull();
    // A service account keeps its name.
    expect(screen.getByText("Release bot")).toBeDefined();

    await explainFirstDenial(router);
  });
});

describe("the audit explorer's links", () => {
  it("opens with the range and filters of a link, such as the would-be denials of a server", async () => {
    const to = new Date().toISOString();
    const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { test } = await openConsole(
      `/audit?decision=observed&server=${fixtureId("srv", 2)}&from=${from}&to=${to}`,
      { permissions: auditAnalyst, fetch: fakeGateway() },
    );

    expect(await auditRows()).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Custom" }).getAttribute("aria-checked")).toBe("true");
    const list = test.requests
      .map((request) => new URL(request.url))
      .find((url) => url.pathname.endsWith("/audit-records"));
    expect(list?.searchParams.get("filter[from]")).toBe(from);
    expect(list?.searchParams.get("filter[to]")).toBe(to);
    expect(list?.searchParams.get("filter[server]")).toBe(fixtureId("srv", 2));
  });
});

describe("the audit explorer's pages", () => {
  it("pages through a long range and back", async () => {
    await openConsole("/audit", {
      permissions: auditAnalyst,
      fetch: fakeGateway({ ...gatewayFixtures, auditRecords: manyAuditRecords() }),
    });
    expect(await auditRows()).toHaveLength(50);

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(async () => expect(await auditRows()).toHaveLength(12));
    expect(screen.getByRole("button", { name: "Next page" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    await waitFor(async () => expect(await auditRows()).toHaveLength(50));
  });
});

describe("the audit explorer when the viewer comes back", () => {
  it("shows newer calls when the viewer comes back, as a call is no event, but keeps a later page", async () => {
    const { test } = await openConsole("/audit", {
      permissions: auditAnalyst,
      fetch: fakeGateway({ ...gatewayFixtures, auditRecords: manyAuditRecords() }),
    });
    expect(await auditRows()).toHaveLength(50);
    const first = rangeEnds(test)[0]!;

    await comeBack();

    await waitFor(() => expect(Math.max(...rangeEnds(test))).toBeGreaterThan(first));
    expect(await auditRows()).toHaveLength(50);
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(async () => expect(await auditRows()).toHaveLength(12));
    const latest = Math.max(...rangeEnds(test));

    await comeBack();

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(Math.max(...rangeEnds(test))).toBe(latest);
    expect(await auditRows()).toHaveLength(12);
  });
});

describe("the audit explorer's details", () => {
  it("gives the focus back to the call's link when its details close", async () => {
    await openConsole("/audit", { permissions: auditAnalyst, fetch: fakeGateway() });
    const [first] = await auditRows();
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
});
