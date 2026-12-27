import { readFileSync } from "node:fs";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  eventCatalogue,
  eventSchema,
  eventTypes,
  type IGatewayActor,
  type IGatewayEvent,
  type IGatewayEventAudience,
  type IGatewayEventData,
  type IGatewayEventType,
  isStepOfFocus,
  PERMISSIONS,
  TOUR_CALLS,
  TOUR_STEPS,
} from "@fundusstack/gateway-sdk/contracts";

let lastId = 0;

/**
 * The `audience` that `eventSchema` requires of an event of `type`: one
 * `permission` entry on `tenant:<tenantId>` per permission of its catalogue
 * entry, as the service builds it.
 */
function eventAudienceOf(type: IGatewayEventType, tenantId: string): IGatewayEventAudience[] {
  return eventCatalogue[type].audience.map((permission) => ({
    kind: "permission",
    resource: `tenant:${tenantId}`,
    permission,
  }));
}

/** Lowercase Crockford base32. */
const CROCKFORD = "0123456789abcdefghjkmnpqrstvwxyz";

/** A distinct id with `prefix`, the form of pseudonyms. */
function createId(prefix: string): string {
  lastId += 1;
  const digits = Array.from(lastId.toString(32).padStart(26, "0"), (digit) => CROCKFORD[parseInt(digit, 32)]);
  return `${prefix}_${digits.join("")}`;
}

/** A distinct UUIDv7, the form of the gateway's and the platform's ids. */
function resourceId(): string {
  lastId += 1;
  return `0193a000-0000-7000-8000-${lastId.toString(16).padStart(12, "0")}`;
}

const tenantId = resourceId();
const serverId = resourceId();
const toolId = resourceId();
const promptId = resourceId();
const virtualServerId = resourceId();
const approvalId = resourceId();
const reidentificationId = resourceId();
const hash = "a".repeat(64);
const time = "2026-12-02T08:00:00.000Z";

const admin = { type: "user", id: resourceId() } as const;
const system = { type: "system" } as const;
const pseudonym = { type: "user", id: createId("psn") } as const;
const agent = { type: "service_account", id: resourceId() } as const;

/** At least one valid `data` per event type; the type makes sure none is missing. */
const samples: { [TType in IGatewayEventType]: IGatewayEventData<TType>[] } = {
  "gateway.gateway.provisioned": [{}],
  "gateway.settings.changed": [{ changes: { isSecondApproverRequired: { from: false, to: true } } }],
  "gateway.server.registered": [{ serverId }],
  "gateway.server.updated": [
    { serverId, changedFields: ["url", "displayName"] },
    {
      serverId,
      changedFields: ["callTimeoutMs", "argumentValidation"],
      limits: { callTimeoutMs: { from: 60_000, to: 120_000 }, argumentValidation: { from: true, to: false } },
    },
  ],
  "gateway.server.credentials_changed": [{ serverId, credentialKind: "shared" }],
  "gateway.server.removed": [{ serverId }],
  "gateway.server.approved": [
    { serverId, approvalId, isSelfApproved: false },
    { serverId, isSelfApproved: true },
  ],
  "gateway.server.rejected": [{ serverId, approvalId }],
  "gateway.server.blocked": [{ serverId }],
  "gateway.server.unblocked": [{ serverId }],
  "gateway.server.observe_mode_changed": [{ serverId, isObserved: true }],
  "gateway.tool.definition_changed": [
    { serverId, toolId, change: "added", definitionHash: hash },
    { serverId, toolId, change: "removed" },
  ],
  "gateway.tool.approved": [{ serverId, toolId, definitionHash: hash, approvalId }],
  "gateway.tool.rejected": [{ serverId, toolId, definitionHash: hash }],
  "gateway.prompt.definition_changed": [{ serverId, promptId, change: "changed", definitionHash: hash }],
  "gateway.prompt.approved": [{ serverId, promptId, definitionHash: hash }],
  "gateway.prompt.rejected": [{ serverId, promptId, definitionHash: hash, approvalId }],
  "gateway.virtual_server.created": [{ virtualServerId }],
  "gateway.virtual_server.updated": [{ virtualServerId, changedFields: ["tools"] }],
  "gateway.virtual_server.deleted": [{ virtualServerId }],
  "gateway.permission.granted": [
    {
      permissionId: resourceId(),
      serverId,
      objectType: "server",
      objectId: serverId,
      access: "sampling",
      subjectType: "team",
      subjectId: resourceId(),
      shouldIncludeSubteams: true,
    },
    {
      permissionId: resourceId(),
      serverId,
      objectType: "tool",
      objectId: toolId,
      access: "tools",
      subjectType: "service_account",
      subjectId: resourceId(),
      shouldIncludeSubteams: false,
    },
  ],
  "gateway.permission.revoked": [
    {
      permissionId: resourceId(),
      serverId,
      objectType: "prompt",
      objectId: promptId,
      access: "prompts",
      subjectType: "user",
      subjectId: resourceId(),
      shouldIncludeSubteams: false,
    },
  ],
  "gateway.kill_switch.triggered": [
    { killSwitchId: resourceId(), scope: "person" },
    { killSwitchId: resourceId(), scope: "tool", serverId, toolId },
  ],
  "gateway.kill_switch.released": [
    { killSwitchId: resourceId(), scope: "server", serverId },
    { killSwitchId: resourceId(), scope: "prompt", serverId, promptId },
  ],
  "gateway.connection.created": [{ serverId }],
  "gateway.connection.revoked": [{ serverId }],
  "gateway.audit_records.exported": [{ format: "ocsf", from: time, to: time, recordCount: 3 }],
  "gateway.audit_records.expired": [
    { cutoff: time, recordCount: 10, reidentificationCount: 0, pseudonymCount: 2 },
  ],
  "gateway.tenant_data.purged": [{ dataRetainedUntil: time }],
  "gateway.person.erased": [
    { grantCount: 2, killSwitchCount: 1, connectionCount: 1, reidentificationCount: 0 },
  ],
  "gateway.reidentification.requested": [{ reidentificationId, approvalId }],
  "gateway.reidentification.approved": [{ reidentificationId, approvalId }],
  "gateway.reidentification.rejected": [{ reidentificationId, approvalId }],
  "gateway.reidentification.closed": [{ reidentificationId, approvalId, reason: "subject_erased" }],
  "gateway.pseudonym.reidentified": [{ approvalId }],
  "gateway.tour.started": [
    { focus: "general", step: "overview", call: "none", isContinued: false },
    { focus: "security", step: "observed", call: "browser", isContinued: true },
  ],
  "gateway.tour.step_reached": [{ focus: "architecture", step: "bundles", call: "none" }],
  "gateway.tour.tool_called": [{ focus: "general", step: "call", call: "client" }],
  "gateway.tour.left": [{ focus: "compliance", step: "denied", call: "none" }],
  "gateway.tour.finished": [{ focus: "compliance", step: "proof", call: "browser" }],
};

/** A whole event of `type` with `data`, its audience and a fitting actor. */
function eventWith(type: IGatewayEventType, data: unknown, actor?: IGatewayActor) {
  const defaultActor = { pseudonym, user: admin, service_account: agent, system }[
    eventCatalogue[type].actors[0] ?? "user"
  ];
  return {
    id: createId("evt"),
    type,
    tenantId,
    occurredAt: time,
    actor: actor ?? defaultActor,
    data,
    audience: eventAudienceOf(type, tenantId),
  };
}

/** Whether `eventSchema` accepts the event. */
function accepts(event: unknown): boolean {
  return eventSchema.safeParse(event).success;
}

/** Whether `eventSchema` accepts an event of `type` with `data`. */
function acceptsData(type: IGatewayEventType, data: Record<string, unknown>): boolean {
  return accepts(eventWith(type, data));
}

/** Whether `eventSchema` accepts an event of `type` with `data` and `actor`. */
function acceptsWith(
  type: IGatewayEventType,
  data: Record<string, unknown>,
  actor: Record<string, unknown>,
): boolean {
  return accepts(eventWith(type, data, actor as unknown as IGatewayActor));
}

/** The permissions of the audience of `type`. */
function audiencePermissionsOf(type: IGatewayEventType): string[] {
  return eventAudienceOf(type, tenantId).map((entry) =>
    entry.kind === "permission" ? entry.permission : entry.kind,
  );
}

/** The first sample of `type`. */
function sampleOf(type: IGatewayEventType): Record<string, unknown> {
  return samples[type][0] as Record<string, unknown>;
}

describe("event types", () => {
  it("are named gateway.<resource>.<event> and unique", () => {
    for (const type of eventTypes) {
      expect(type).toMatch(/^gateway\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/u);
    }
    expect(new Set(eventTypes).size).toBe(eventTypes.length);
  });

  it("include the initial set of the README and every other named type", () => {
    const named = [
      "settings.changed",
      "server.registered",
      "server.approved",
      "server.blocked",
      "server.observe_mode_changed",
      "server.updated",
      "tool.definition_changed",
      "prompt.definition_changed",
      "tool.approved",
      "prompt.approved",
      "permission.granted",
      "permission.revoked",
      "kill_switch.triggered",
      "kill_switch.released",
      "connection.created",
      "connection.revoked",
      "reidentification.requested",
      "reidentification.approved",
      "reidentification.rejected",
      "reidentification.closed",
      "pseudonym.reidentified",
      "audit_records.exported",
      "audit_records.expired",
    ];
    expect(eventTypes).toEqual(expect.arrayContaining(named.map((type) => `gateway.${type}`)));
  });

  it.each([
    ["the repository README", "../../../README.md"],
    ["the package README", "../README.md"],
  ])("are each listed in %s", (_name, path) => {
    const readme = readFileSync(new URL(path, import.meta.url), "utf8");
    for (const type of eventTypes) {
      expect(readme).toContain(`\`${type}\``);
    }
  });

  it("type the plain envelope as the schema accepts it", () => {
    expectTypeOf<keyof IGatewayEvent>().toEqualTypeOf<
      "id" | "type" | "tenantId" | "occurredAt" | "actor" | "data" | "audience"
    >();
    expectTypeOf<IGatewayEvent["actor"]>().toEqualTypeOf<IGatewayActor>();
    expectTypeOf<IGatewayEvent["audience"]>().toEqualTypeOf<IGatewayEventAudience[]>();
  });

  it("type the data of each event type narrowly", () => {
    expectTypeOf<IGatewayEventData<"gateway.audit_records.exported">["format"]>().toEqualTypeOf<
      "json" | "ocsf"
    >();
    expectTypeOf<IGatewayEventData<"gateway.kill_switch.triggered">["scope"]>().toEqualTypeOf<
      "server" | "tool" | "prompt" | "person"
    >();

    expectTypeOf<IGatewayEventData<"gateway.server.observe_mode_changed">>().toEqualTypeOf<{
      serverId: string;
      isObserved: boolean;
    }>();
  });
});

describe("eventSchema", () => {
  it.each(eventTypes)("accepts valid events of %s", (type) => {
    for (const data of samples[type]) {
      const result = eventSchema.safeParse(eventWith(type, data));

      expect(result.error?.issues).toBeUndefined();
    }
  });

  it.each(eventTypes)("requires the audience of %s, in any order", (type) => {
    const { audience, ...event } = eventWith(type, sampleOf(type));

    expect(accepts(event)).toBe(false);
    expect(accepts({ ...event, audience: audience.toReversed() })).toBe(true);
  });

  it.each(eventTypes)("rejects a field of %s that is not listed", (type) => {
    expect(accepts(eventWith(type, { ...sampleOf(type), displayName: "Jira" }))).toBe(false);
  });

  it.each(eventTypes)("rejects names, email addresses and free text in every string of %s", (type) => {
    for (const data of samples[type]) {
      for (const [field, value] of Object.entries(data as Record<string, unknown>)) {
        const freeText = "Jane Doe <jane.doe@example.com>";
        const replaced = typeof value === "string" ? freeText : Array.isArray(value) ? [freeText] : undefined;
        if (replaced === undefined) continue;

        expect({ field, accepted: accepts(eventWith(type, { ...data, [field]: replaced })) }).toEqual({
          field,
          accepted: false,
        });
      }
    }
  });

  it("accepts only the members of the plain envelope and the gateway's types", () => {
    const type = "gateway.server.registered";
    const event = eventWith(type, { serverId });

    expect(Object.keys(event).toSorted()).toEqual(
      ["actor", "audience", "data", "id", "occurredAt", "tenantId", "type"].toSorted(),
    );
    expect(accepts({ ...event, source: "fundus-gateway" })).toBe(false);
    expect(
      accepts({ ...event, traceparent: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01" }),
    ).toBe(false);
    expect(accepts({ ...event, tenantId: "" })).toBe(false);
    expect(accepts({ ...event, occurredAt: "yesterday" })).toBe(false);
    expect(accepts({ ...event, type: "gateway.server_registered" })).toBe(false);
    expect(accepts({ ...event, type: "gateway.server.exploded" })).toBe(false);
  });

  it("requires the actor of a usage event to be a pseudonym or a service account", () => {
    const type = "gateway.connection.created";
    const data = sampleOf(type);

    expect(accepts(eventWith(type, data, pseudonym))).toBe(true);
    expect(accepts(eventWith(type, data, agent))).toBe(true);
    expect(accepts(eventWith(type, data, admin))).toBe(false);
    expect(acceptsWith(type, data, { ...pseudonym, displayName: "Jane" })).toBe(false);
    expect(acceptsWith(type, data, { ...pseudonym, pseudonymous: true })).toBe(false);
    expect(accepts(eventWith(type, data, system))).toBe(false);
    expect(accepts(eventWith("gateway.connection.revoked", { serverId }, system))).toBe(true);
  });

  it("names actors by id only, and the gateway without one", () => {
    const type = "gateway.server.registered";

    expect(acceptsWith(type, { serverId }, { ...admin, displayName: "Jane Doe" })).toBe(false);
    expect(acceptsWith(type, { serverId }, { ...agent, displayName: "Report bot" })).toBe(false);
    expect(accepts(eventWith(type, { serverId }, { type: "user", id: "jane.doe@example.com" }))).toBe(false);
    expect(
      accepts(
        eventWith("gateway.audit_records.expired", sampleOf("gateway.audit_records.expired"), {
          type: "system",
          id: "fundus-gateway",
        } as IGatewayActor),
      ),
    ).toBe(false);
  });

  it("allows only a person to request, decide and reveal a re-identification, and only the gateway to close it", () => {
    for (const type of [
      "gateway.reidentification.requested",
      "gateway.reidentification.approved",
      "gateway.reidentification.rejected",
      "gateway.pseudonym.reidentified",
    ] as const) {
      expect(accepts(eventWith(type, sampleOf(type), admin))).toBe(true);
      expect(accepts(eventWith(type, sampleOf(type), agent))).toBe(false);
      expect(accepts(eventWith(type, sampleOf(type), system))).toBe(false);
    }
    for (const type of [
      "gateway.reidentification.closed",
      "gateway.audit_records.expired",
      "gateway.tenant_data.purged",
      "gateway.person.erased",
    ] as const) {
      expect(accepts(eventWith(type, sampleOf(type), system))).toBe(true);
      expect(accepts(eventWith(type, sampleOf(type), admin))).toBe(false);
    }
  });

  it("requires the actor of an administrative event to be accountable, never a pseudonym", () => {
    const type = "gateway.kill_switch.triggered";
    const data = sampleOf(type);

    expect(accepts(eventWith(type, data, admin))).toBe(true);
    expect(accepts(eventWith(type, data, agent))).toBe(true);
    expect(
      accepts(
        eventWith("gateway.reidentification.closed", samples["gateway.reidentification.closed"][0], system),
      ),
    ).toBe(true);
    expect(accepts(eventWith(type, data, pseudonym))).toBe(false);
  });

  it("rejects an audience other than the event type's", () => {
    const type = "gateway.connection.created";
    const event = eventWith(type, sampleOf(type));

    expect(accepts({ ...event, audience: [{ kind: "user", id: admin.id }] })).toBe(false);
    expect(accepts({ ...event, audience: [{ kind: "tenant" }] })).toBe(false);
    expect(accepts({ ...event, audience: eventAudienceOf(type, resourceId()) })).toBe(false);
  });

  it("carries old and new values of server limits only as numbers and booleans", () => {
    expect(
      acceptsData("gateway.server.updated", {
        serverId,
        changedFields: ["callTimeoutMs"],
        limits: { callTimeoutMs: { from: "60s", to: "120s" } },
      }),
    ).toBe(false);
    expect(
      acceptsData("gateway.server.updated", {
        serverId,
        changedFields: ["url"],
        limits: { url: { from: 1, to: 2 } },
      }),
    ).toBe(false);
  });

  it("compares the audience entry by entry", () => {
    const type = "gateway.server.registered";
    const event = eventWith(type, { serverId });
    const [first, second, third] = event.audience;

    expect(accepts({ ...event, audience: [first, second] })).toBe(false);
    expect(accepts({ ...event, audience: [first, second, third, third] })).toBe(false);
    expect(
      accepts({
        ...event,
        audience: [first, { kind: "permission", resource: `tenant:${tenantId}`, permission: "a\nb" }, third],
      }),
    ).toBe(false);
  });

  it("carries act for a service account using the gateway, never for a pseudonym or an administrator", () => {
    const type = "gateway.connection.created";
    const data = sampleOf(type);

    expect(acceptsWith(type, data, { ...agent, act: { sub: "app_01jh5xclient" } })).toBe(true);
    expect(acceptsWith(type, data, { ...agent, act: "app_01jh5xclient" })).toBe(false);
    expect(acceptsWith(type, data, { ...pseudonym, act: { sub: "app_01jh5xclient" } })).toBe(false);
    expect(acceptsWith(type, data, { ...agent, act: { sub: "Jane's agent" } })).toBe(false);
    expect(acceptsWith(type, data, { ...agent, act: { sub: "app_01jh5xclient", name: "Jira" } })).toBe(false);
    expect(
      acceptsWith("gateway.server.registered", { serverId }, { ...agent, act: { sub: "app_01jh5xclient" } }),
    ).toBe(false);
  });

  it("requires old and new values exactly when a limit changed", () => {
    const type = "gateway.server.updated";

    expect(acceptsData(type, { serverId, changedFields: ["callTimeoutMs"] })).toBe(false);
    expect(
      acceptsData(type, {
        serverId,
        changedFields: ["url"],
        limits: { responseSizeBytes: { from: 1, to: 2 } },
      }),
    ).toBe(false);
  });

  it("names the target of a kill switch by scope, and never a person", () => {
    const type = "gateway.kill_switch.triggered";
    const killSwitchId = resourceId();
    const valid = (data: Record<string, unknown>) => accepts(eventWith(type, { killSwitchId, ...data }));

    expect(valid({ scope: "person", serverId })).toBe(false);
    expect(valid({ scope: "person", userId: resourceId() })).toBe(false);
    expect(valid({ scope: "server" })).toBe(false);
    expect(valid({ scope: "server", serverId, toolId })).toBe(false);
    expect(valid({ scope: "tool", toolId })).toBe(false);
    expect(valid({ scope: "prompt", serverId, toolId })).toBe(false);
  });

  it("checks what a grant is on and to whom", () => {
    const [server, tool] = samples["gateway.permission.granted"] as Record<string, unknown>[];

    expect(acceptsData("gateway.permission.granted", { ...tool, access: "sampling" })).toBe(false);
    expect(acceptsData("gateway.permission.granted", { ...tool, objectId: createId("tol") })).toBe(false);
    expect(acceptsData("gateway.permission.granted", { ...server, objectId: resourceId() })).toBe(false);
    // The platform's ids are UUIDv7; an earlier prefixed id is none.
    expect(acceptsData("gateway.permission.granted", { ...server, subjectId: createId("usr") })).toBe(false);
    expect(acceptsData("gateway.permission.granted", { ...tool, shouldIncludeSubteams: true })).toBe(false);
  });

  it("names the guided tour's steps of the focus only, and nobody who takes it", () => {
    const type = "gateway.tour.step_reached";

    expect(acceptsData(type, { focus: "general", step: "bundles", call: "none" })).toBe(false);
    expect(acceptsData(type, { focus: "sales", step: "overview", call: "none" })).toBe(false);
    expect(accepts(eventWith(type, sampleOf(type), admin))).toBe(false);
    expect(accepts(eventWith(type, sampleOf(type), pseudonym))).toBe(false);
    expect(audiencePermissionsOf(type)).toEqual([]);
    expect(isStepOfFocus({ focus: "compliance", step: "denied" })).toBe(true);
    expect(isStepOfFocus({ focus: "compliance", step: "servers" })).toBe(false);
    for (const steps of Object.values(TOUR_STEPS)) {
      expect(steps.length).toBeLessThanOrEqual(7);
      expect(steps.slice(-2)).toEqual(["call", "proof"]);
    }
    expect(TOUR_CALLS).toEqual(["none", "client", "browser"]);
  });

  it("requires a hash unless a definition was removed", () => {
    const type = "gateway.tool.definition_changed";

    expect(accepts(eventWith(type, { serverId, toolId, change: "changed" }))).toBe(false);
    expect(accepts(eventWith(type, { serverId, toolId, change: "removed", definitionHash: hash }))).toBe(
      false,
    );
    expect(accepts(eventWith(type, { serverId, toolId, change: "added", definitionHash: "abc" }))).toBe(
      false,
    );
  });

  it("rejects an export whose range ends before it starts", () => {
    const type = "gateway.audit_records.exported";

    expect(
      accepts(eventWith(type, { format: "json", from: time, to: "2026-12-01T00:00:00Z", recordCount: 1 })),
    ).toBe(false);
  });
});

describe("the event audience", () => {
  it("never addresses a user or a team", () => {
    for (const type of eventTypes) {
      const event = eventWith(type, sampleOf(type));
      expect(accepts(event)).toBe(true);
      expect(accepts({ ...event, audience: [{ kind: "user", id: resourceId() }] })).toBe(false);
      expect(accepts({ ...event, audience: [{ kind: "team", id: resourceId() }] })).toBe(false);
    }
  });

  it("sends usage to audit readers and re-identifications to their holders", () => {
    expect(audiencePermissionsOf("gateway.connection.created")).toEqual(["gateway_read_audit"]);
    expect(audiencePermissionsOf("gateway.pseudonym.reidentified")).toEqual(["gateway_reidentify_audit"]);
    expect(audiencePermissionsOf("gateway.kill_switch.triggered")).toEqual(["gateway_use_kill_switch"]);
    expect(audiencePermissionsOf("gateway.permission.granted")).toEqual(["gateway_manage_servers"]);
    expect(audiencePermissionsOf("gateway.server.registered")).toEqual([
      "gateway_manage_servers",
      "gateway_approve_servers",
      "gateway_use_kill_switch",
    ]);
    for (const type of [
      "gateway.server.approved",
      "gateway.tool.rejected",
      "gateway.prompt.approved",
    ] as const) {
      expect(audiencePermissionsOf(type)).toEqual(["gateway_manage_servers", "gateway_approve_servers"]);
    }
  });

  it("uses only the tenant-wide permissions besides use, by their SpiceDB names", () => {
    const declared = Object.values(PERMISSIONS)
      .filter((permission) => permission !== PERMISSIONS.use)
      .map((permission) => permission.replace(/[.-]/gu, "_"));
    for (const type of eventTypes) {
      expect(declared).toEqual(expect.arrayContaining([...eventCatalogue[type].audience]));
    }
  });
});

describe("eventCatalogue", () => {
  it("pseudonymises exactly the two connection events", () => {
    const pseudonymous = eventTypes.filter((type) => eventCatalogue[type].actors.includes("pseudonym"));

    expect(pseudonymous.toSorted()).toEqual(
      ["gateway.connection.created", "gateway.connection.revoked"].toSorted(),
    );
  });
});
