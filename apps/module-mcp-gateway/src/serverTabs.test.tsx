import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { serverTabs, type ServerTabsProps } from "@fundusstack/mcp-gateway-contracts/extension-points";
import { defineModule, definePlugin } from "@fundusstack/module-sdk";
import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { fakeGateway } from "../test/fixtures/services/fakeGateway.ts";
import { fixtureId } from "../test/fixtures/services/fixtureId.ts";
import { openConsole } from "./services/openConsole.tsx";

afterEach(cleanup);

/** A tab of another module: what it renders with the server's id. */
function CostsTab({ serverId }: ServerTabsProps) {
  return <p>{`Costs of ${serverId}`}</p>;
}

/** The labels of the tabs on the page, in order. */
function tabLabels(): (string | null)[] {
  return screen.getAllByRole("tab").map((tab) => tab.textContent);
}

/** A module of another product that adds a tab to the page of a server, for holders of `x-costs.view`. */
const costs = defineModule({
  slug: "x-costs",
  version: "1.0.0",
  plugins: [
    definePlugin(serverTabs, {
      meta: { label: { en: "Costs", de: "Kosten" } },
      isEnabled: ({ permissions: granted }) => granted.has("x-costs.view"),
      load: async () => CostsTab,
    }),
  ],
});

describe("the extension point serverTabs", () => {
  const jira = `/servers/${fixtureId("srv", 1)}`;
  const ownTabs = ["Overview", "Tools", "Credentials", "Virtual servers", "Activity"];

  it("shows the tab of another module after the gateway's own and renders it with the server's id", async () => {
    const { test } = await openConsole(jira, {
      permissions: [permissions.manageServers, "x-costs.view"],
      fetch: fakeGateway(),
    });
    expect(await test.register(costs)).toMatchObject({ isOk: true });

    await waitFor(() => expect(tabLabels()).toEqual([...ownTabs, "Costs"]));
    const costsTab = screen.getByRole("tab", { name: "Costs" });
    fireEvent.mouseDown(costsTab);
    fireEvent.focus(costsTab);
    expect(await screen.findByText(`Costs of ${fixtureId("srv", 1)}`)).toBeDefined();

    act(() => test.setPermissions([permissions.use, permissions.manageServers]));
    await waitFor(() => expect(tabLabels()).toEqual(ownTabs));
  });

  it("shows only the gateway's own tabs without a plugin", async () => {
    await openConsole(jira, { permissions: [permissions.manageServers], fetch: fakeGateway() });

    expect(await screen.findByRole("heading", { level: 1, name: "Jira" })).toBeDefined();
    expect(tabLabels()).toEqual(ownTabs);
  });
});
