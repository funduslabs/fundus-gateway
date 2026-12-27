import { describe, expect, it } from "vitest";
import { PERMISSIONS, spiceDbPermissionNameOf } from "@fundusstack/gateway-sdk/contracts";

describe("permissions", () => {
  it("names every permission gateway.<verb>_<noun>, in SpiceDB gateway_<verb>_<noun>", () => {
    for (const permission of Object.values(PERMISSIONS)) {
      expect(permission).toMatch(/^gateway\.[a-z]+(?:_[a-z]+)*$/u);
      expect(spiceDbPermissionNameOf(permission)).toBe(permission.replace("gateway.", "gateway_"));
    }
  });
});
