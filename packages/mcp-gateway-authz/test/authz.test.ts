import { schemaFragmentProblemOf } from "@fundusstack/server-sdk/spicedb";
import { OBJECT_PERMISSIONS, schemaFragment, SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import { describe, expect, it } from "vitest";

describe("schemaFragment", () => {
  it("passes the fragment check of the platform", () => {
    expect(schemaFragmentProblemOf({ namespace: "mcp_gateway", fragment: schemaFragment })).toBeUndefined();
  });

  it("names its definitions after SCHEMA_TYPES and its permissions after OBJECT_PERMISSIONS", () => {
    for (const type of Object.values(SCHEMA_TYPES)) {
      expect(schemaFragment).toContain(`definition ${type} {`);
    }
    for (const permission of Object.values(OBJECT_PERMISSIONS)) {
      const [type, name] = permission.split("#");
      const definition = new RegExp(`definition ${type} \\{[^}]*permission ${name} =`, "u");

      expect(schemaFragment).toMatch(definition);
    }
  });
});
