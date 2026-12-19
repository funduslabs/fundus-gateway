import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { gatewayFixtures } from "../../../test/fixtures/constants/gatewayFixtures.ts";
import { fakeGateway } from "../../../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../../../test/fixtures/services/fixtureId.ts";
import { managingApprover as approver } from "./constants/managingApprover.ts";
import { openServers } from "./services/openServers.ts";
import { openTab } from "./services/openTab.ts";

afterEach(cleanup);

describe("server credentials in the console", () => {
  it("configures the credential of a waiting server, which then waits for approval", async () => {
    await openServers(`/servers/${fixtureId("srv", 5)}`);

    fireEvent.click(await screen.findByRole("button", { name: "Configure the credential" }));
    const reference = await screen.findByRole("textbox", { name: /^Secret reference/u });
    fireEvent.change(reference, { target: { value: "secret/wiki" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the reference" }));
    expect(await screen.findByText("Enter a reference starting with vault:// or azkv://.")).toBeDefined();

    fireEvent.change(reference, { target: { value: "vault://secret/wiki#token" } });
    fireEvent.click(screen.getByRole("radio", { name: "Header" }));
    fireEvent.change(screen.getByLabelText(/^Header name/u), { target: { value: "X-API-Key" } });
    fireEvent.click(screen.getByRole("button", { name: "Save the reference" }));

    expect(await screen.findByText("The discovery found 1 tool; it waits for approval")).toBeDefined();
    expect(screen.getByText("vault://secret/wiki#token")).toBeDefined();
  });
});

describe("stored secrets in the console", () => {
  it("stores the secret of a waiting stored_secret server, which is never shown again", async () => {
    const servers = gatewayFixtures.servers.map((server) =>
      server.id === fixtureId("srv", 5) ? { ...server, credentialMode: "stored_secret" as const } : server,
    );
    openServers(`/servers/${fixtureId("srv", 5)}`, approver, fakeGateway({ ...gatewayFixtures, servers }));

    fireEvent.click(await screen.findByRole("button", { name: "Configure the credential" }));
    expect(await screen.findByText("Not stored yet")).toBeDefined();
    const secret = screen.getByLabelText(/^Secret/u);
    expect(secret.getAttribute("type")).toBe("password");
    fireEvent.change(secret, { target: { value: " api-key " } });
    fireEvent.click(screen.getByRole("button", { name: "Store the secret" }));
    expect(
      await screen.findByText("Enter the secret: printable characters without leading or trailing spaces."),
    ).toBeDefined();

    fireEvent.change(secret, { target: { value: "api-key-of-wiki" } });
    fireEvent.click(screen.getByRole("button", { name: "Store the secret" }));

    expect(await screen.findByText("The discovery found 1 tool; it waits for approval")).toBeDefined();
    expect(screen.getByText("Stored, encrypted")).toBeDefined();
    expect(screen.queryByDisplayValue("api-key-of-wiki")).toBeNull();
    expect(screen.getByRole("button", { name: "Remove the secret" })).toBeDefined();
  });
});

describe("server tabs in the console", () => {
  it("shows the tools with their pins, the virtual servers using the server and its activity", async () => {
    await openServers(`/servers/${fixtureId("srv", 2)}`);

    expect(await screen.findByText("1 tool waits for approval of its definition")).toBeDefined();
    openTab("Tools");
    expect(await screen.findByText("confluence__update_page")).toBeDefined();
    expect(screen.getByText("Changed, waits for re-approval")).toBeDefined();

    openTab("Virtual servers");
    const using = await screen.findByRole("table", { name: "Virtual servers using the server" });
    expect(await within(using).findByRole("link", { name: "Support desk" })).toBeDefined();
    expect(within(using).getByText("2 tools")).toBeDefined();

    openTab("Activity");
    expect(await screen.findByText(/^The gateway: The definition of the tool changed\./u)).toBeDefined();
  });
});

describe("the server list in the console", () => {
  it("filters the servers that need attention and the ones I own", async () => {
    await openServers("/servers");

    const table = await screen.findByRole("table", { name: "Servers" });
    expect(await within(table).findByRole("link", { name: "Legacy CRM" })).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: "Needs attention" }));
    await waitFor(() => expect(within(table).queryByRole("link", { name: "Legacy CRM" })).toBeNull());
    expect(await within(table).findByRole("link", { name: "Ticket archive" })).toBeDefined();
    expect(within(table).getByRole("link", { name: "Team wiki" })).toBeDefined();

    fireEvent.click(screen.getByRole("switch", { name: "Only servers I own" }));
    expect(await within(table).findByText("No server matches the filters.")).toBeDefined();
  });
});
