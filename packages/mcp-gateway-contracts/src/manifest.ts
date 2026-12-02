import { defineManifest } from "@funduslabs/manifest";
import packageJson from "../package.json" with { type: "json" };
import { slug } from "./slug.ts";

/**
 * The gateway's `fundus-manifest.json`. The service serves this object at
 * `/fundus-manifest.json`, so the published contracts and the served
 * manifest are the same (ADR G-0016 §6). `version` is this package's
 * version, the one slot fills of other products target.
 */
export const manifest = defineManifest({
  id: slug,
  name: "MCP Gateway",
  description: "Approve, govern and audit every access of AI agents to internal systems via MCP.",
  version: packageJson.version,
  requiredPlatformVersion: "0.x",
  oauthResources: ["/mcp/{virtualServer}"],
});
