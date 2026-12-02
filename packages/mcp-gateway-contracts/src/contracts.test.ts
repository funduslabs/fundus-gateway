import { createId, idPrefix } from "@funduslabs/core";
import { validateManifest } from "@funduslabs/manifest";
import { describe, expect, expectTypeOf, it } from "vitest";
import packageJson from "../package.json" with { type: "json" };
import {
  eventPrefix,
  eventSource,
  type IdPrefix,
  idPrefixes,
  manifest,
  manifestPath,
  type ServerDetailTabsProps,
  slots,
  slug,
} from "./index.ts";

describe("manifest", () => {
  it("validates against the manifest schema", () => {
    const result = validateManifest(manifest);

    expect(result.ok).toBe(true);
  });

  it("survives a round trip through JSON, as the platform reads it", () => {
    const result = validateManifest(JSON.parse(JSON.stringify(manifest)));

    expect(result).toEqual({ ok: true, value: expect.objectContaining({ id: slug }) });
  });

  it("identifies the gateway with the version of this package", () => {
    expect(manifest).toMatchObject({ id: "mcp-gateway", version: packageJson.version });
  });

  it("names the platform major it needs", () => {
    expect(manifest.requiredPlatformVersion).toBe("0.x");
  });

  it("serves the MCP endpoint of every virtual server as an OAuth protected resource", () => {
    expect(manifest.oauthResources).toEqual(["/mcp/{virtualServer}"]);
  });

  it("is served at /fundus-manifest.json", () => {
    expect(manifestPath).toBe("/fundus-manifest.json");
  });
});

describe("events", () => {
  it("use the prefix mcp_gateway and the source fundus-mcp-gateway", () => {
    expect(eventPrefix).toBe("mcp_gateway");
    expect(eventSource).toBe("fundus-mcp-gateway");
  });

  it("derive the prefix from the slug", () => {
    expect(eventPrefix).toBe(slug.replaceAll("-", "_"));
    expect(eventSource).toBe(`fundus-${slug}`);
  });
});

describe("idPrefixes", () => {
  const prefixes = Object.values(idPrefixes);

  it("are accepted by createId and read back by idPrefix", () => {
    for (const prefix of prefixes) {
      expect(idPrefix(createId(prefix))).toBe(prefix);
    }
  });

  it("are unique", () => {
    expect(new Set(prefixes).size).toBe(prefixes.length);
  });

  it("type each prefix as a literal", () => {
    expectTypeOf(idPrefixes.server).toEqualTypeOf<"srv">();
    expectTypeOf<"srv">().toExtend<IdPrefix>();
    expectTypeOf<"usr">().not.toExtend<IdPrefix>();
  });
});

describe("slots", () => {
  it("are named <slug>.<view>.<place>", () => {
    for (const slot of Object.values(slots)) {
      const [owner, view, place, ...rest] = slot.split(".");

      expect({ owner, rest }).toEqual({ owner: slug, rest: [] });
      expect([view, place]).toEqual([
        expect.stringMatching(/^[a-z][a-z0-9_]*$/u),
        expect.stringMatching(/^[a-z][a-z0-9_]*$/u),
      ]);
    }
  });

  it("offer the server detail tabs with the server's id", () => {
    expect(slots.serverDetailTabs).toBe("mcp-gateway.server_detail.tabs");
    expectTypeOf<ServerDetailTabsProps>().toEqualTypeOf<{ serverId: string }>();
  });
});
