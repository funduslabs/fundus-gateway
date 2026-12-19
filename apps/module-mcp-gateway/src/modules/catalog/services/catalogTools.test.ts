import { describe, expect, it } from "vitest";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";
import { gatewayFixtures } from "../../../../test/fixtures/constants/gatewayFixtures.ts";
import type { CatalogTool } from "../interfaces/CatalogTool.ts";
import { catalogDescriptionOf } from "./catalogDescriptionOf.ts";
import { catalogToolStateOf } from "./catalogToolStateOf.ts";
import { catalogToolsInOrder } from "./catalogToolsInOrder.ts";
import { serversToConnectOf } from "./serversToConnectOf.ts";

/** A usable tool of the Jira server that needs no personal connection. */
const tool: CatalogTool = {
  toolId: fixtureId("tol", 1),
  exposedName: "jira__search",
  name: "search",
  title: null,
  description: { en: "Finds issues.", de: "Findet Vorgänge." },
  descriptionSource: "template",
  serverId: fixtureId("srv", 1),
  serverName: "Jira",
  usable: true,
  reason: null,
  connection: "not_required",
};

describe("the state of a catalog tool", () => {
  it("is ready, needs a connection, or names why it cannot be used", () => {
    expect(catalogToolStateOf(tool)).toBe("ready");
    expect(catalogToolStateOf({ ...tool, connection: "connected" })).toBe("ready");
    expect(catalogToolStateOf({ ...tool, connection: "missing" })).toBe("connect");
    expect(
      catalogToolStateOf({ ...tool, usable: false, reason: "permission_missing", connection: "missing" }),
    ).toBe("permission_missing");
  });
});

describe("the description of a catalog tool", () => {
  it("follows the console's language and falls back to English", () => {
    expect(catalogDescriptionOf(tool, "de")).toBe("Findet Vorgänge.");
    expect(catalogDescriptionOf(tool, "en")).toBe("Finds issues.");
    expect(catalogDescriptionOf({ ...tool, description: { en: "Finds issues.", de: "" } }, "de")).toBe(
      "Finds issues.",
    );
  });
});

describe("the servers to connect", () => {
  it("names each server once, only for tools the person may use otherwise", () => {
    const support = gatewayFixtures.catalog.find((entry) => entry.slug === "support-desk")!;
    expect(serversToConnectOf(support)).toEqual([{ serverId: fixtureId("srv", 1), serverName: "Jira" }]);
    const engineering = gatewayFixtures.catalog.find((entry) => entry.slug === "engineering")!;
    expect(serversToConnectOf(engineering)).toEqual([]);
  });
});

describe("the order of catalog tools", () => {
  it("puts the usable ones first", () => {
    const blocked = { ...tool, exposedName: "jira__archive", usable: false, reason: "stopped" as const };
    expect(catalogToolsInOrder([blocked, tool]).map((entry) => entry.exposedName)).toEqual([
      "jira__search",
      "jira__archive",
    ]);
  });
});
