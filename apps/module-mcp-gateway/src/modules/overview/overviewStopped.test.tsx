import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { securityPermissions as security } from "./constants/securityPermissions.ts";
import { cardOf as card } from "./services/cardOf.ts";
import { rowsOf } from "./services/rowsOf.ts";

afterEach(cleanup);

describe("the overview's current permissions", () => {
  it("shows only what the current permissions cover, whatever the answer holds", async () => {
    // The fake answers every part, as a cached answer from before a role changed would.
    await openConsole("", { permissions: [permissions.approveServers], fetch: fakeGateway() });
    const pending = await card("What is waiting for me?");
    expect(await within(pending).findByText(/wait for your approval/u)).toBeDefined();
    expect(within(pending).queryByText(/re-identify/u)).toBeNull();
    const stopped = await card("Is anything stopped?");
    expect(await within(stopped).findByText("1 server is blocked:")).toBeDefined();
    expect(within(stopped).queryByText(/Kill switches stop/u)).toBeNull();
    expect(within(stopped).queryByRole("link", { name: "Open the kill switches" })).toBeNull();
  });
});

describe("the overview's stops", () => {
  it("says what is stopped and opens the kill switches", async () => {
    await openConsole("", { permissions: security, fetch: fakeGateway() });
    const stopped = await card("Is anything stopped?");
    expect(
      await within(stopped).findByText("Kill switches stop 0 servers, 1 tool and 0 people."),
    ).toBeDefined();
    expect(within(stopped).getByText("1 server is blocked:")).toBeDefined();
    // No reason is shown: it is free text and may name a person.
    expect(within(stopped).queryByText(/duplicate issues/u)).toBeNull();

    fireEvent.click(within(stopped).getByRole("link", { name: "Open the kill switches" }));

    const inEffect = await screen.findByRole("table", { name: "Stopped now" });
    expect(await rowsOf(inEffect)).toHaveLength(1);
  });
});

describe("the overview's blocked servers", () => {
  it("opens the blocked servers", async () => {
    const { router } = await openConsole("", { permissions: security, fetch: fakeGateway() });
    fireEvent.click(
      await within(await card("Is anything stopped?")).findByRole("link", {
        name: "Open the blocked servers",
      }),
    );

    await waitFor(() => expect(router.state.location.search).toEqual({ status: "blocked" }));
    expect((await screen.findByRole("radio", { name: "Blocked" })).getAttribute("aria-checked")).toBe("true");
    const servers = await screen.findByRole("table");
    const rows = await rowsOf(servers);
    expect(rows).toHaveLength(1);
    expect(within(rows[0]!).getByText("Legacy CRM")).toBeDefined();
  });
});

describe("the overview's counted period", () => {
  it("counts up to now again on request", async () => {
    const { test } = await openConsole("", { permissions: [permissions.readAudit], fetch: fakeGateway() });
    await within(await card("What was blocked?")).findByText(/were blocked/u);
    const ends = () =>
      test.requests
        .map((request) => new URL(request.url))
        .filter((url) => url.pathname.endsWith("/overview/denials"))
        .map((url) => url.searchParams.get("filter[to]"));
    expect(screen.getByText(/^Counted until /u)).toBeDefined();
    const first = ends()[0]!;
    await new Promise((resolve) => setTimeout(resolve, 5));

    fireEvent.click(screen.getByRole("button", { name: "Count up to now" }));

    await waitFor(() => expect(ends().length).toBe(2));
    expect(Date.parse(ends()[1]!)).toBeGreaterThan(Date.parse(first));
  });

  it("counts up to now again when the viewer comes back, as a call is no event", async () => {
    const { test } = await openConsole("", { permissions: [permissions.readAudit], fetch: fakeGateway() });
    await within(await card("What was blocked?")).findByText(/were blocked/u);
    const ends = () =>
      test.requests
        .map((request) => new URL(request.url))
        .filter((url) => url.pathname.endsWith("/overview/denials"))
        .map((url) => Date.parse(url.searchParams.get("filter[to]")!));
    const first = ends()[0]!;
    await new Promise((resolve) => setTimeout(resolve, 5));

    act(() => void window.dispatchEvent(new Event("visibilitychange")));

    await waitFor(() => expect(Math.max(...ends())).toBeGreaterThan(first));
  });
});
