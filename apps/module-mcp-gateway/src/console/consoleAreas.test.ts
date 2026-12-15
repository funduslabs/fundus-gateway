import { eventPrefix, manifest } from "@fundusstack/mcp-gateway-contracts";
import { isNavigationIconName } from "@funduslabs/ui";
import { describe, expect, it } from "vitest";
import de from "../locales/de.json";
import en from "../locales/en.json";
import { consoleAreas } from "./consoleAreas.ts";

/** The dotted keys of a nested resource. */
function keysOf(resource: object, prefix = ""): string[] {
  return Object.entries(resource).flatMap(([key, value]) =>
    typeof value === "string" ? [`${prefix}${key}`] : keysOf(value as object, `${prefix}${key}.`),
  );
}

describe("console areas", () => {
  it("are the manifest's navigation, with the same paths and permissions", () => {
    expect(
      manifest.navigation.map((entry) => ({
        id: entry.id,
        path: entry.path,
        ...("permission" in entry ? { permission: `${eventPrefix}.${entry.permission}` } : {}),
      })),
    ).toEqual(Object.values(consoleAreas));
  });

  it("have icons of the @funduslabs/ui icon set", () => {
    for (const entry of manifest.navigation) expect(isNavigationIconName(entry.icon)).toBe(true);
  });
});

describe("translations", () => {
  it("have the same keys in English and German", () => {
    expect(keysOf(de).toSorted()).toEqual(keysOf(en).toSorted());
  });

  it("have a title, description and empty state for every area", () => {
    for (const area of Object.keys(consoleAreas)) {
      for (const key of ["title", "description", "emptyTitle", "emptyDescription"]) {
        expect(keysOf(en)).toContain(`pages.${area}.${key}`);
      }
    }
  });
});
