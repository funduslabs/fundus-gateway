import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { QueryClient } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { auditAnalyst } from "./constants/auditAnalyst.ts";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Everything the query client holds or handed its mutation subscribers, as JSON. */
function cachedJson(queryClient: QueryClient, seen: readonly unknown[]): string {
  return JSON.stringify([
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
}

/** Reveals the identity of the open request and confirms it. */
async function reveal(): Promise<void> {
  fireEvent.click(await screen.findByRole("button", { name: "Reveal the identity" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Reveal" }));
}

describe("the revealed identity", () => {
  it("keeps the identity out of every cache and drops it on another request", async () => {
    const { queryClient, router } = await openConsole(`/audit/reidentifications/${fixtureId("rid", 2)}`, {
      permissions: auditAnalyst,
      fetch: fakeGateway(),
    });
    const seen: unknown[] = [];
    queryClient.getMutationCache().subscribe((event) => seen.push(event.mutation?.state.data));
    await reveal();
    expect(await screen.findByText("Re-identified view: this disclosure was recorded")).toBeDefined();
    expect(screen.getByText(fixtureId("usr", 7))).toBeDefined();
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Identity (re-identified)"));
    expect(cachedJson(queryClient, seen)).not.toContain(fixtureId("usr", 7));

    await router.navigate({ to: `/mcp-gateway/audit/reidentifications/${fixtureId("rid", 3)}` });
    expect(await screen.findByText("The second person rejected the request", { exact: false })).toBeDefined();
    expect(screen.queryByText("Re-identified view: this disclosure was recorded")).toBeNull();
    expect(screen.queryByText(fixtureId("usr", 7))).toBeNull();
  });
});

describe("the reveal after its window", () => {
  it("reveals nothing once the window has passed", async () => {
    await openConsole(`/audit/reidentifications/${fixtureId("rid", 4)}`, {
      permissions: auditAnalyst,
      fetch: fakeGateway(),
    });
    await reveal();

    expect((await screen.findByRole("alert")).textContent).toContain(
      "The time to reveal the identity has passed.",
    );
    expect(screen.queryByText("Re-identified view: this disclosure was recorded")).toBeNull();
  });
});

describe("the re-identifications for someone who only reads the log", () => {
  it("keeps the re-identifications from someone who only reads the log", async () => {
    const { test } = await openConsole("/audit/reidentifications", { permissions: [permissions.readAudit] });

    expect(await screen.findByText("You cannot open this area")).toBeDefined();
    expect(test.requests).toEqual([]);
  });
});
