import { eventPrefix, manifest } from "@funduslabs/mcp-gateway-contracts";
import type { FakePlatformInput } from "@funduslabs/testing";

/**
 * The gateway's manifest as the fake platform (on `@funduslabs/manifest`
 * 0.2, ADR G-0016) validates it: the contracts' manifest, completed with
 * the members of manifest version 1 that it does not declare yet
 * (`manifestVersion`, `eventPrefix`, `module`, localized texts, a platform
 * version range of manifest version 1). The
 * contracts move to that version with FUN-105; then the defaults below
 * are overridden by the contracts' own members and this falls away.
 */
export const fakePlatformManifest: FakePlatformInput["manifest"] = {
  manifestVersion: 1,
  eventPrefix,
  module: { entry: "/mf-manifest.json" },
  ...manifest,
  requiredPlatformVersion: "^0.0",
  name: typeof manifest.name === "string" ? { en: manifest.name, de: manifest.name } : manifest.name,
  description:
    typeof manifest.description === "string"
      ? { en: manifest.description, de: manifest.description }
      : manifest.description,
};
