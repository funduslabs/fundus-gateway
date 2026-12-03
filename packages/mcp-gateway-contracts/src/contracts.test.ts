import { readFileSync } from "node:fs";
import { schemaFragmentProblemOf } from "@funduslabs/authz";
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
  mcpErrorCodes,
  objectPermissions,
  permissions,
  schemaFragment,
  schemaTypes,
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

  it("names the platform versions it works with: the minor its console is built against", () => {
    expect(manifest.requiredPlatformVersion).toBe("^0.2");
  });

  it("lists the console's areas in the navigation, in English and German", () => {
    expect(
      manifest.navigation.map((entry) => [
        entry.id,
        entry.path,
        "permission" in entry ? entry.permission : undefined,
      ]),
    ).toEqual([
      ["overview", "/", undefined],
      ["catalog", "/catalog", undefined],
      ["connections", "/connections", undefined],
      ["servers", "/servers", "manage_servers"],
      ["approvals", "/approvals", "approve_servers"],
      ["virtual-servers", "/virtual-servers", "manage_servers"],
      ["access", "/access", "manage_servers"],
      ["kill-switches", "/kill-switches", "use_kill_switch"],
      ["audit", "/audit", "read_audit"],
    ]);
    for (const entry of manifest.navigation) {
      expect(Object.keys(entry.label)).toEqual(["en", "de"]);
    }
  });

  it("declares the tenant-wide permissions of ADR 0001 in English and German", () => {
    expect(manifest.permissions.map((permission) => `${eventPrefix}.${permission.name}`)).toEqual(
      Object.values(permissions).filter((permission) => permission !== permissions.use),
    );
    for (const permission of manifest.permissions) {
      expect(Object.keys(permission.label)).toEqual(["en", "de"]);
      expect(Object.keys(permission.description)).toEqual(["en", "de"]);
    }
  });

  it("names every permission mcp_gateway.<verb>_<noun>", () => {
    for (const permission of Object.values(permissions)) {
      expect(permission).toMatch(/^mcp_gateway\.[a-z]+(?:_[a-z]+)*$/u);
    }
  });

  it("carries the SpiceDB schema fragment and offers the slots", () => {
    expect(manifest.schema).toBe(schemaFragment);
    expect(manifest.slots.offers.map((offer) => offer.id)).toEqual(Object.values(slots));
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

describe("mcpErrorCodes", () => {
  const gatewayCodes = [
    mcpErrorCodes.permissionMissing,
    mcpErrorCodes.awaitingApproval,
    mcpErrorCodes.stopped,
    mcpErrorCodes.connectionMissing,
    mcpErrorCodes.upstreamUnavailable,
    mcpErrorCodes.responseTooLarge,
    mcpErrorCodes.inputRefused,
  ];

  it("uses the codes MCP 2026-07-28 defines with their meaning", () => {
    expect([
      mcpErrorCodes.headerMismatch,
      mcpErrorCodes.missingRequiredClientCapability,
      mcpErrorCodes.unsupportedProtocolVersion,
    ]).toEqual([-32020, -32021, -32022]);
  });

  it("keeps the codes of ADR 0015", () => {
    expect(mcpErrorCodes).toEqual({
      parseError: -32700,
      invalidRequest: -32600,
      methodNotFound: -32601,
      invalidParams: -32602,
      internalError: -32603,
      headerMismatch: -32020,
      missingRequiredClientCapability: -32021,
      unsupportedProtocolVersion: -32022,
      permissionMissing: -31001,
      awaitingApproval: -31002,
      stopped: -31003,
      connectionMissing: -31004,
      upstreamUnavailable: -31005,
      responseTooLarge: -31006,
      inputRefused: -31007,
    });
  });

  it("allocates the gateway's own codes outside the JSON-RPC reserved range", () => {
    for (const code of gatewayCodes) expect(code < -32768 || code > -32000).toBe(true);
  });

  it("never emits a code MCP reserves from earlier versions", () => {
    expect(Object.values(mcpErrorCodes)).not.toContain(-32002);
    expect(Object.values(mcpErrorCodes)).not.toContain(-32042);
  });

  it("gives every situation its own code", () => {
    expect(new Set(Object.values(mcpErrorCodes)).size).toBe(Object.values(mcpErrorCodes).length);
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

describe("schemaFragment", () => {
  it("passes the fragment check of the platform", () => {
    expect(schemaFragmentProblemOf({ namespace: eventPrefix, fragment: schemaFragment })).toBeUndefined();
  });

  it("is the fragment of ADR 0001 §2", () => {
    const adr = readFileSync(
      new URL("../../../docs/decisions/0001-access-model-and-spicedb-schema.md", import.meta.url),
      "utf8",
    );
    const block = /```zed\n([\s\S]*?)```/u.exec(adr)?.[1];

    expect(schemaFragment).toBe(block?.trim());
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
