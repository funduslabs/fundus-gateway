import { schemaFragmentProblemOf } from "@fundusstack/authz";
import { objectPermissions, schemaFragment, schemaTypes } from "@fundusstack/mcp-gateway-authz";
import { describe, expect, it } from "vitest";

describe("schemaFragment", () => {
  it("passes the fragment check of the platform", () => {
    expect(schemaFragmentProblemOf({ namespace: "mcp_gateway", fragment: schemaFragment })).toBeUndefined();
  });

  it("names its definitions after schemaTypes and its permissions after objectPermissions", () => {
    for (const type of Object.values(schemaTypes)) {
      expect(schemaFragment).toContain(`definition ${type} {`);
    }
    for (const permission of Object.values(objectPermissions)) {
      const [type, name] = permission.split("#");
      const definition = new RegExp(`definition ${type} \\{[^}]*permission ${name} =`, "u");

      expect(schemaFragment).toMatch(definition);
    }
  });
});
