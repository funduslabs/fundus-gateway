import { readFileSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "@funduslabs/mcp-gateway-contracts";
import { describe, expect, it } from "vitest";

/**
 * The shared singletons that platform 0.2.0, the oldest platform `^0.2`
 * admits, provides. The remote requires `^` the version it is built with
 * (ADR G-0016 §5.3), so building with anything newer would make the
 * console fail to load on that platform.
 */
const oldestPlatform = {
  requiredPlatformVersion: "^0.2",
  singletons: {
    react: "19.3.1",
    "react-dom": "19.3.1",
    "@tanstack/react-router": "1.170.46",
    "@tanstack/react-query": "5.108.4",
    "@funduslabs/ui": "1.1.0",
    "@funduslabs/module-sdk": "0.2.0",
  },
};

/** Compares two `major.minor.patch` versions. */
function compareVersions(left: string, right: string): number {
  const [a, b] = [left, right].map((version) => version.split(".").map(Number));
  for (let index = 0; index < 3; index += 1) {
    const difference = (a?.[index] ?? 0) - (b?.[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

describe("shared singletons", () => {
  it("are listed for the platform range of the manifest", () => {
    expect(manifest.requiredPlatformVersion).toBe(oldestPlatform.requiredPlatformVersion);
  });

  it.each(Object.entries(oldestPlatform.singletons))(
    "%s is built no newer than the oldest platform provides (%s)",
    (name, provided) => {
      const installed = JSON.parse(
        readFileSync(join(import.meta.dirname, "..", "node_modules", name, "package.json"), "utf8"),
      ) as { version: string };
      expect(compareVersions(installed.version, provided)).toBeLessThanOrEqual(0);
    },
  );
});
