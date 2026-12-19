import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gatewayFixtures } from "../../../test/fixtures/constants/gatewayFixtures.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { openConsole } from "../../services/openConsole.tsx";
import { auditAnalyst } from "./constants/auditAnalyst.ts";
import { auditRows } from "./services/auditRows.ts";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the audit explorer for someone who only reads the log", () => {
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
    await waitFor(async () => expect(await auditRows()).toHaveLength(2));
    // The filters show the chosen ids, which the session cannot name.
    expect(screen.getByRole("combobox", { name: "Server" }).textContent).toContain(fixtureId("srv", 1));
    expect(screen.getByRole("combobox", { name: "Tool" }).textContent).toContain(fixtureId("tol", 1));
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

describe("the audit explorer's range in the URL", () => {
  it("refuses a malformed end of a custom range instead of widening it", async () => {
    await openConsole("/audit?range=custom&from=2026-12-01T00:00:00Z&to=2026-12-01T10:0x:00Z", {
      permissions: auditAnalyst,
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
    await openConsole("/audit?range=constructor", { permissions: auditAnalyst, fetch: fakeGateway() });

    expect(await auditRows()).toHaveLength(7);
    expect(screen.getByRole("radio", { name: "Last 24 hours" }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("the audit explorer's MCP clients", () => {
  it("names each call's client by its label and filters by it from a call's details", async () => {
    const { router } = await openConsole(`/audit?record=${fixtureId("aud", 2)}`, {
      permissions: auditAnalyst,
      fetch: fakeGateway(),
    });
    const panel = await screen.findByRole("dialog", { name: "Call details" });
    expect(within(panel).getByText("Client 2")).toBeDefined();
    fireEvent.click(within(panel).getByRole("button", { name: "Show only this client's calls" }));

    await waitFor(() => expect(router.state.location.search).toEqual({ client: "Client 2" }));
    // The calls of the second person, the only one using Client 2; one is still running.
    await waitFor(async () => expect(await auditRows()).toHaveLength(3));
    expect((screen.getByRole("searchbox", { name: "MCP client" }) as HTMLInputElement).value).toBe(
      "Client 2",
    );
  });

  it("filters by a label typed into the client field, and ignores anything else", async () => {
    const { router } = await openConsole("/audit", { permissions: auditAnalyst, fetch: fakeGateway() });
    expect(await auditRows()).toHaveLength(7);
    const field = screen.getByRole("searchbox", { name: "MCP client" });

    fireEvent.change(field, { target: { value: "app_claude" } });
    expect(await screen.findByText("Enter a label such as Client 2.")).toBeDefined();
    expect(router.state.location.search).toEqual({});

    fireEvent.change(field, { target: { value: "Client 1" } });
    await waitFor(() => expect(router.state.location.search).toEqual({ client: "Client 1" }));
    await waitFor(async () => expect(await auditRows()).toHaveLength(3));
  });
});
