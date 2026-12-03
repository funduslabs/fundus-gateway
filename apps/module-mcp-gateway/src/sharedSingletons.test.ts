import { readFileSync } from "node:fs";
import { join } from "node:path";
import { manifest } from "@funduslabs/mcp-gateway-contracts";
import { describe, expect, it } from "vitest";

/**
 * The shared singletons that platform 0.2.0, the oldest platform `^0.2`
 * admits, provides. The remote requires `^` the version it is built with
 * (ADR G-0016 §5.3), so building with anything newer would make the
 * console fail to load on that platform.
 *
 * One exception: `@funduslabs/module-sdk`. Platform 0.2.2 shares 0.3.0 and
 * the platforms before it share 0.2.x, which `^` keeps apart, so no build
 * loads on both. The console is built for 0.2.2, which the bundle and the
 * chart run; its pages do not load on 0.2.0 and 0.2.1.
 */
const oldestPlatform = {
  requiredPlatformVersion: "^0.2",
  singletons: {
    react: "19.3.1",
    "react-dom": "19.3.1",
    "@tanstack/react-router": "1.170.46",
    "@tanstack/react-query": "5.108.4",
    "@funduslabs/ui": "1.1.0",
    "@funduslabs/module-sdk": "0.3.0",
  },
};

/**
 * Whether `provided` satisfies `^installed`, the range the remote requires:
 * the same major, the same minor below 1.0, and not older.
 */
function satisfiesCaret(provided: string, installed: string): boolean {
  const [have, want] = [provided, installed].map((version) => version.split(".").map(Number));
  if (have?.[0] !== want?.[0]) return false;
  if (want?.[0] === 0 && have?.[1] !== want?.[1]) return false;
  return compareVersions(provided, installed) >= 0;
}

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
    "%s is built so that the oldest platform's %s satisfies the remote's ^ range",
    (name, provided) => {
      const installed = JSON.parse(
        readFileSync(join(import.meta.dirname, "..", "node_modules", name, "package.json"), "utf8"),
      ) as { version: string };
      expect(satisfiesCaret(provided, installed.version)).toBe(true);
    },
  );
});
