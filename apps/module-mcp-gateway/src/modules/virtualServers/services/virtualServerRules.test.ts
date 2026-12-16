import { describe, expect, it } from "vitest";
import { collidingNames } from "./collidingNames.ts";
import { mcpUrlOf } from "./mcpUrlOf.ts";
import { slugFromName } from "./slugFromName.ts";
import { virtualServerRules } from "./virtualServerRules.ts";

describe("slugFromName", () => {
  it.each([
    ["Sales Assistant", "sales-assistant"],
    ["  Über Größe & Maß ", "uber-grosse-mass"],
    ["2026 Finance -- Q4!", "finance-q4"],
    ["!!!", ""],
    ["a".repeat(80), "a".repeat(63)],
  ])("proposes %j as %j", (name, slug) => {
    expect(slugFromName(name)).toBe(slug);
  });

  it("proposes only slugs the gateway accepts", () => {
    for (const name of ["Sales Assistant", "x".repeat(70), "Team 42 / Ops"]) {
      expect(slugFromName(name)).toMatch(virtualServerRules.slugPattern);
    }
  });
});

describe("collidingNames", () => {
  it("lists exposed names used more than once", () => {
    expect(
      collidingNames([{ exposedName: "jira__a" }, { exposedName: "jira__b" }, { exposedName: "jira__a" }]),
    ).toEqual(new Set(["jira__a"]));
    expect(collidingNames([{ exposedName: "jira__a" }])).toEqual(new Set());
  });
});

describe("mcpUrlOf", () => {
  it("is the MCP endpoint below the platform proxy", () => {
    expect(mcpUrlOf("https://acme.fundus.example", "support")).toBe(
      "https://acme.fundus.example/api/mcp-gateway/v1/mcp/support",
    );
  });
});
