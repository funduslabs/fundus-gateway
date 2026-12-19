import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { securityPermissions as security } from "./constants/securityPermissions.ts";
import { cardOf as card } from "./services/cardOf.ts";

afterEach(cleanup);

describe("the overview's periods", () => {
  it("counts another period", async () => {
    const gateway = fakeGateway();
    const { router, test } = await openConsole("", { permissions: [permissions.readAudit], fetch: gateway });
    await card("What was blocked?");

    fireEvent.click(screen.getByRole("radio", { name: "Last 24 hours" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ period: "24h" }));
    expect(
      await within(await card("What was blocked?")).findByText(/blocked .* in the last 24 hours\.$/u),
    ).toBeDefined();
    const denials = test.requests
      .map((request) => new URL(request.url))
      .filter((url) => url.pathname.endsWith("/overview/denials"))
      .at(-1)!;
    const from = Date.parse(denials.searchParams.get("filter[from]")!);
    const to = Date.parse(denials.searchParams.get("filter[to]")!);
    expect(to - from).toBe(24 * 60 * 60 * 1000);
  });
});

describe("the overview without an answer", () => {
  it("shows anyone without a question the way to the catalog", async () => {
    const { test } = await openConsole("");

    expect(await screen.findByText("No questions to answer for your role")).toBeDefined();
    expect(screen.getByRole("link", { name: "Open the catalog" }).getAttribute("href")).toBe(
      "/mcp-gateway/catalog",
    );
    expect(test.requests).toEqual([]);
  });

  it("explains an answer that could not be loaded and loads it again", async () => {
    let failing = true;
    const gateway = fakeGateway();
    await openConsole("", {
      permissions: [permissions.useKillSwitch],
      fetch: (request) => (failing ? new Response(null, { status: 503 }) : gateway(request)),
    });
    const stopped = await card("Is anything stopped?");
    expect(await within(stopped).findByRole("alert")).toBeDefined();

    failing = false;
    fireEvent.click(within(stopped).getByRole("button", { name: "Try again" }));

    expect(
      await within(stopped).findByText("Kill switches stop 0 servers, 1 tool and 0 people."),
    ).toBeDefined();
  });
});

describe("the overview in German", () => {
  it("shows German texts in German", async () => {
    await openConsole("", { permissions: security, fetch: fakeGateway(), language: "de" });

    expect(await screen.findByRole("heading", { level: 2, name: "Was wurde blockiert?" })).toBeDefined();
    expect(await screen.findByText("Kill-Switches stoppen 0 Server, 1 Tool und 0 Personen.")).toBeDefined();
  });
});
