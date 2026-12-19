import { describe, expect, it } from "vitest";
import { PERMISSIONS, spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";

describe("permissions", () => {
  it("names every permission mcp-gateway.<verb>_<noun>, in SpiceDB mcp_gateway_<verb>_<noun>", () => {
    for (const permission of Object.values(PERMISSIONS)) {
      expect(permission).toMatch(/^mcp-gateway\.[a-z]+(?:_[a-z]+)*$/u);
      expect(spiceDbPermissionNameOf(permission)).toBe(permission.replace("mcp-gateway.", "mcp_gateway_"));
    }
  });
});
