import { readFileSync } from "node:fs";
import { type Actor, createEvent, createId, type EventAudience } from "@funduslabs/core";
import { describe, expect, expectTypeOf, it } from "vitest";
import {
  eventAudienceOf,
  eventCatalogue,
  eventPrefix,
  eventSchema,
  eventSource,
  eventTypes,
  idPrefixes,
  manifest,
  type McpGatewayEvent,
  type McpGatewayEventData,
  type McpGatewayEventType,
} from "./index.ts";

const tenantId = createId("ten");
const serverId = createId(idPrefixes.server);
const toolId = createId(idPrefixes.tool);
const promptId = createId(idPrefixes.prompt);
const virtualServerId = createId(idPrefixes.virtualServer);
const approvalId = createId(idPrefixes.approval);
const reidentificationId = createId(idPrefixes.reidentificationRequest);
const auditRecordId = createId(idPrefixes.auditRecord);
const hash = "a".repeat(64);
const time = "2026-12-02T08:00:00.000Z";

const admin: Actor = { type: "user", id: createId("usr") };
const system: Actor = { type: "system", id: "fundus-mcp-gateway" };
const pseudonym: Actor = { type: "user", id: createId("psn"), pseudonymous: true };
const agent: Actor = { type: "service_account", id: createId("sac") };

/** Fields every call event shares. */
const call = { auditRecordId, virtualServerId, durationMs: 12 };

/** At least one valid `data` per event type; the type makes sure none is missing. */
const samples: { [TType in McpGatewayEventType]: McpGatewayEventData<TType>[] } = {
  "mcp_gateway.gateway_provisioned": [{}],
  "mcp_gateway.server_registered": [{ serverId }],
  "mcp_gateway.server_updated": [
    { serverId, changedFields: ["url", "displayName"] },
    {
      serverId,
      changedFields: ["callTimeoutMs", "argumentValidation"],
      limits: { callTimeoutMs: { from: 60_000, to: 120_000 }, argumentValidation: { from: true, to: false } },
    },
  ],
  "mcp_gateway.server_credentials_changed": [{ serverId, credentialKind: "shared" }],
  "mcp_gateway.server_removed": [{ serverId }],
  "mcp_gateway.server_approved": [
    { serverId, approvalId, selfApproved: false },
    { serverId, selfApproved: true },
  ],
  "mcp_gateway.server_rejected": [{ serverId, approvalId }],
  "mcp_gateway.server_blocked": [{ serverId }],
  "mcp_gateway.server_unblocked": [{ serverId }],
  "mcp_gateway.server_observe_mode_changed": [{ serverId, observed: true }],
  "mcp_gateway.tool_definition_changed": [
    { serverId, toolId, change: "added", definitionHash: hash },
    { serverId, toolId, change: "removed" },
  ],
  "mcp_gateway.tool_approved": [{ serverId, toolId, definitionHash: hash, approvalId }],
  "mcp_gateway.tool_rejected": [{ serverId, toolId, definitionHash: hash }],
  "mcp_gateway.prompt_definition_changed": [{ serverId, promptId, change: "changed", definitionHash: hash }],
  "mcp_gateway.prompt_approved": [{ serverId, promptId, definitionHash: hash }],
  "mcp_gateway.prompt_rejected": [{ serverId, promptId, definitionHash: hash, approvalId }],
  "mcp_gateway.virtual_server_created": [{ virtualServerId }],
  "mcp_gateway.virtual_server_updated": [{ virtualServerId, changedFields: ["tools"] }],
  "mcp_gateway.virtual_server_deleted": [{ virtualServerId }],
  "mcp_gateway.permission_granted": [
    {
      permissionId: createId(idPrefixes.permission),
      serverId,
      objectType: "server",
      objectId: serverId,
      access: "sampling",
      subjectType: "team",
      subjectId: createId("tea"),
      includeSubteams: true,
    },
    {
      permissionId: createId(idPrefixes.permission),
      serverId,
      objectType: "tool",
      objectId: toolId,
      access: "tools",
      subjectType: "service_account",
      subjectId: createId("sac"),
      includeSubteams: false,
    },
  ],
  "mcp_gateway.permission_revoked": [
    {
      permissionId: createId(idPrefixes.permission),
      serverId,
      objectType: "prompt",
      objectId: promptId,
      access: "prompts",
      subjectType: "user",
      subjectId: createId("usr"),
      includeSubteams: false,
    },
  ],
  "mcp_gateway.kill_switch_triggered": [
    { killSwitchId: createId(idPrefixes.killSwitch), scope: "person" },
    { killSwitchId: createId(idPrefixes.killSwitch), scope: "tool", serverId, toolId },
  ],
  "mcp_gateway.kill_switch_released": [
    { killSwitchId: createId(idPrefixes.killSwitch), scope: "server", serverId },
    { killSwitchId: createId(idPrefixes.killSwitch), scope: "prompt", serverId, promptId },
  ],
  "mcp_gateway.connection_created": [{ serverId }],
  "mcp_gateway.connection_revoked": [{ serverId }],
  "mcp_gateway.audit_records_exported": [{ format: "ocsf", from: time, to: time, recordCount: 3 }],
  "mcp_gateway.audit_records_expired": [
    { cutoff: time, recordCount: 10, reidentificationCount: 0, pseudonymCount: 2 },
  ],
  "mcp_gateway.tenant_data_purged": [{ dataRetainedUntil: time }],
  "mcp_gateway.person_erased": [
    { grantCount: 2, killSwitchCount: 1, connectionCount: 1, reidentificationCount: 0 },
  ],
  "mcp_gateway.background_work_paused": [{}],
  "mcp_gateway.background_work_resumed": [{}],
  "mcp_gateway.reidentification_requested": [{ reidentificationId, approvalId }],
  "mcp_gateway.reidentification_approved": [{ reidentificationId, approvalId }],
  "mcp_gateway.reidentification_rejected": [{ reidentificationId, approvalId }],
  "mcp_gateway.reidentification_closed": [{ reidentificationId, approvalId, reason: "subject_erased" }],
  "mcp_gateway.pseudonym_reidentified": [{ approvalId }],
  "mcp_gateway.tool_called": [
    {
      ...call,
      serverId,
      method: "tools/call",
      itemType: "tool",
      itemId: toolId,
      exposedName: "jira__create_issue",
      decision: "allowed",
      reason: "granted",
      permission: "mcp_gateway/tool#admit",
      outcome: "succeeded",
    },
    {
      ...call,
      serverId,
      method: "tools/call",
      itemType: "tool",
      itemId: toolId,
      exposedName: "db__query",
      decision: "observed",
      reason: "permission_missing",
      permission: "mcp_gateway/tool#call",
      wouldHaveBeenDenied: true,
      outcome: "failed",
      errorCode: -31005,
    },
  ],
  "mcp_gateway.tool_denied": [
    {
      ...call,
      serverId,
      method: "tools/call",
      itemType: "tool",
      itemId: toolId,
      exposedName: "jira__create_issue",
      decision: "denied",
      reason: "stopped",
      permission: "mcp_gateway/tool#admit",
      outcome: "denied",
      errorCode: -31003,
    },
  ],
  "mcp_gateway.prompt_retrieved": [
    {
      ...call,
      serverId,
      method: "prompts/get",
      itemType: "prompt",
      itemId: promptId,
      exposedName: "jira__triage",
      decision: "allowed",
      reason: "granted",
      permission: "mcp_gateway/prompt#get",
      outcome: "succeeded",
    },
  ],
  "mcp_gateway.prompt_denied": [
    {
      ...call,
      method: "prompts/get",
      itemType: "prompt",
      decision: "denied",
      reason: "awaiting_approval",
      permission: "mcp_gateway/prompt#get",
      outcome: "denied",
      errorCode: -31002,
    },
  ],
  "mcp_gateway.resource_read": [
    {
      ...call,
      serverId,
      method: "resources/read",
      itemType: "resource",
      decision: "allowed",
      reason: "granted",
      permission: "mcp_gateway/server#read_resources",
      outcome: "timed_out",
    },
  ],
  "mcp_gateway.resource_denied": [
    {
      ...call,
      serverId,
      method: "resources/read",
      itemType: "resource",
      decision: "denied",
      reason: "permission_missing",
      permission: "mcp_gateway/server#read_resources",
      outcome: "denied",
      errorCode: -31001,
    },
  ],
  "mcp_gateway.completion_requested": [
    {
      ...call,
      serverId,
      method: "completion/complete",
      itemType: "prompt",
      itemId: promptId,
      exposedName: "jira__triage",
      decision: "allowed",
      reason: "granted",
      permission: "mcp_gateway/prompt#get",
      outcome: "succeeded",
    },
    {
      ...call,
      serverId,
      method: "completion/complete",
      itemType: "resource",
      decision: "allowed",
      reason: "granted",
      permission: "mcp_gateway/server#read_resources",
      outcome: "succeeded",
    },
  ],
  "mcp_gateway.completion_denied": [
    {
      ...call,
      serverId,
      method: "completion/complete",
      itemType: "resource",
      decision: "denied",
      reason: "connection_missing",
      permission: "mcp_gateway/server#read_resources",
      outcome: "denied",
      errorCode: -31004,
    },
  ],
};

/** A whole event of `type` with `data`, its audience and a fitting actor. */
function eventWith(type: McpGatewayEventType, data: unknown, actor?: Actor) {
  const defaultActor = { pseudonym, user: admin, service_account: agent, system }[
    eventCatalogue[type].actors[0] ?? "user"
  ];
  return {
    ...createEvent({ type, source: eventSource, tenantId, actor: actor ?? defaultActor, data }),
    audience: eventAudienceOf(type, tenantId),
  };
}

/** Whether `eventSchema` accepts the event. */
function accepts(event: unknown): boolean {
  return eventSchema.safeParse(event).success;
}

/** Whether `eventSchema` accepts an event of `type` with `data`. */
function acceptsData(type: McpGatewayEventType, data: Record<string, unknown>): boolean {
  return accepts(eventWith(type, data));
}

/** Whether `eventSchema` accepts an event of `type` with `data` and `actor`. */
function acceptsWith(
  type: McpGatewayEventType,
  data: Record<string, unknown>,
  actor: Record<string, unknown>,
): boolean {
  return accepts(eventWith(type, data, actor as unknown as Actor));
}

/** The permissions of the audience of `type`. */
function audiencePermissionsOf(type: McpGatewayEventType): string[] {
  return eventAudienceOf(type, tenantId).map((entry) =>
    entry.kind === "permission" ? entry.permission : entry.kind,
  );
}

/** The first sample of `type`. */
function sampleOf(type: McpGatewayEventType): Record<string, unknown> {
  return samples[type][0] as Record<string, unknown>;
}

describe("event types", () => {
  it("are named <prefix>.<snake_resource>_<past_tense> and unique", () => {
    for (const type of eventTypes) {
      expect(type).toMatch(new RegExp(`^${eventPrefix}\\.[a-z][a-z0-9]*(?:_[a-z0-9]+)+$`, "u"));
    }
    expect(new Set(eventTypes).size).toBe(eventTypes.length);
  });

  it("are all declared in the manifest", () => {
    expect(manifest.events).toEqual(eventTypes);
  });

  it("include the initial set of the README and every type the ADRs name", () => {
    const named = [
      "server_registered",
      "server_approved",
      "server_blocked",
      "server_observe_mode_changed",
      "server_updated",
      "tool_definition_changed",
      "prompt_definition_changed",
      "tool_approved",
      "prompt_approved",
      "permission_granted",
      "permission_revoked",
      "kill_switch_triggered",
      "kill_switch_released",
      "connection_created",
      "connection_revoked",
      "reidentification_requested",
      "reidentification_approved",
      "reidentification_rejected",
      "reidentification_closed",
      "pseudonym_reidentified",
      "audit_records_exported",
      "audit_records_expired",
      "tool_called",
      "tool_denied",
      "prompt_retrieved",
      "prompt_denied",
      "resource_read",
      "resource_denied",
      "completion_requested",
      "completion_denied",
    ];
    expect(eventTypes).toEqual(expect.arrayContaining(named.map((type) => `${eventPrefix}.${type}`)));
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

  it("type the envelope as the schema accepts it", () => {
    expectTypeOf<McpGatewayEvent["source"]>().toEqualTypeOf<"fundus-mcp-gateway">();
    expectTypeOf<McpGatewayEvent["audience"]>().toEqualTypeOf<EventAudience[]>();
    expectTypeOf<
      McpGatewayEvent<"mcp_gateway.tool_called">["data"]["outcome"]
    >().not.toEqualTypeOf<"denied">();
  });

  it("type the data of each event type narrowly", () => {
    expectTypeOf<McpGatewayEventData<"mcp_gateway.resource_read">["itemType"]>().toEqualTypeOf<"resource">();
    expectTypeOf<
      McpGatewayEventData<"mcp_gateway.resource_read">["permission"]
    >().toEqualTypeOf<"mcp_gateway/server#read_resources">();
    expectTypeOf<McpGatewayEventData<"mcp_gateway.tool_called">["decision"]>().toEqualTypeOf<
      "allowed" | "observed"
    >();
    expectTypeOf<McpGatewayEventData<"mcp_gateway.tool_called">["wouldHaveBeenDenied"]>().toEqualTypeOf<
      true | undefined
    >();

    expectTypeOf<McpGatewayEventData<"mcp_gateway.server_observe_mode_changed">>().toEqualTypeOf<{
      serverId: string;
      observed: boolean;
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

  it("rejects another source, a tenant that is no tenant id and an unknown type", () => {
    const type = "mcp_gateway.server_registered";
    const event = eventWith(type, { serverId });

    expect(accepts({ ...event, source: "fundus-platform" })).toBe(false);
    expect(accepts({ ...event, tenantId: "acme" })).toBe(false);
    expect(accepts({ ...event, type: "mcp_gateway.server_exploded" })).toBe(false);
  });

  it("requires the actor of a usage event to be a pseudonym or a service account", () => {
    const type = "mcp_gateway.tool_called";
    const data = sampleOf(type);

    expect(accepts(eventWith(type, data, pseudonym))).toBe(true);
    expect(accepts(eventWith(type, data, agent))).toBe(true);
    expect(accepts(eventWith(type, data, admin))).toBe(false);
    expect(accepts(eventWith(type, data, { ...pseudonym, displayName: "Jane" }))).toBe(false);
    expect(accepts(eventWith(type, data, { type: "user", id: pseudonym.id }))).toBe(false);
    expect(accepts(eventWith("mcp_gateway.connection_created", { serverId }, admin))).toBe(false);
    expect(accepts(eventWith("mcp_gateway.connection_created", { serverId }, system))).toBe(false);
    expect(accepts(eventWith("mcp_gateway.connection_revoked", { serverId }, system))).toBe(true);
  });

  it("names actors by id only, and the gateway by its source", () => {
    const type = "mcp_gateway.server_registered";

    expect(accepts(eventWith(type, { serverId }, { ...admin, displayName: "Jane Doe" }))).toBe(false);
    expect(accepts(eventWith(type, { serverId }, { ...agent, displayName: "Report bot" }))).toBe(false);
    expect(accepts(eventWith(type, { serverId }, { type: "user", id: "jane.doe@example.com" }))).toBe(false);
    expect(
      accepts(
        eventWith("mcp_gateway.audit_records_expired", sampleOf("mcp_gateway.audit_records_expired"), {
          type: "system",
          id: "jane.doe@example.com",
        }),
      ),
    ).toBe(false);
  });

  it("allows only a person to request, decide and reveal a re-identification, and only the gateway to close it", () => {
    for (const type of [
      "mcp_gateway.reidentification_requested",
      "mcp_gateway.reidentification_approved",
      "mcp_gateway.reidentification_rejected",
      "mcp_gateway.pseudonym_reidentified",
    ] as const) {
      expect(accepts(eventWith(type, sampleOf(type), admin))).toBe(true);
      expect(accepts(eventWith(type, sampleOf(type), agent))).toBe(false);
      expect(accepts(eventWith(type, sampleOf(type), system))).toBe(false);
    }
    for (const type of [
      "mcp_gateway.reidentification_closed",
      "mcp_gateway.audit_records_expired",
      "mcp_gateway.tenant_data_purged",
      "mcp_gateway.person_erased",
      "mcp_gateway.background_work_paused",
      "mcp_gateway.background_work_resumed",
    ] as const) {
      expect(accepts(eventWith(type, sampleOf(type), system))).toBe(true);
      expect(accepts(eventWith(type, sampleOf(type), admin))).toBe(false);
    }
  });

  it("requires the actor of an administrative event to be accountable, never a pseudonym", () => {
    const type = "mcp_gateway.kill_switch_triggered";
    const data = sampleOf(type);

    expect(accepts(eventWith(type, data, admin))).toBe(true);
    expect(accepts(eventWith(type, data, agent))).toBe(true);
    expect(
      accepts(
        eventWith(
          "mcp_gateway.reidentification_closed",
          samples["mcp_gateway.reidentification_closed"][0],
          system,
        ),
      ),
    ).toBe(true);
    expect(accepts(eventWith(type, data, pseudonym))).toBe(false);
  });

  it("rejects an audience other than the event type's", () => {
    const type = "mcp_gateway.tool_called";
    const event = eventWith(type, sampleOf(type));

    expect(accepts({ ...event, audience: [{ kind: "user", id: admin.id }] })).toBe(false);
    expect(accepts({ ...event, audience: [{ kind: "tenant" }] })).toBe(false);
    expect(accepts({ ...event, audience: eventAudienceOf(type, createId("ten")) })).toBe(false);
  });

  it("keeps decision, reason and outcome of a call consistent", () => {
    const [allowed, observed] = samples["mcp_gateway.tool_called"] as Record<string, unknown>[];
    const denied = sampleOf("mcp_gateway.tool_denied");

    expect(acceptsData("mcp_gateway.tool_called", { ...allowed, reason: "permission_missing" })).toBe(false);
    expect(acceptsData("mcp_gateway.tool_called", { ...allowed, wouldHaveBeenDenied: true })).toBe(false);
    expect(acceptsData("mcp_gateway.tool_called", { ...allowed, outcome: "denied" })).toBe(false);
    expect(acceptsData("mcp_gateway.tool_called", { ...observed, wouldHaveBeenDenied: undefined })).toBe(
      false,
    );
    expect(acceptsData("mcp_gateway.tool_called", { ...observed, reason: "granted" })).toBe(false);
    expect(acceptsData("mcp_gateway.tool_denied", { ...denied, decision: "allowed" })).toBe(false);
    expect(acceptsData("mcp_gateway.tool_denied", { ...denied, outcome: "succeeded" })).toBe(false);
    expect(acceptsData("mcp_gateway.tool_denied", { ...denied, reason: "granted" })).toBe(false);
  });

  it("accepts refusals before SpiceDB was asked and in a later round, with the code of their reason", () => {
    const denied = sampleOf("mcp_gateway.tool_denied");
    const { permission: _permission, ...unchecked } = denied;

    expect(
      acceptsData("mcp_gateway.tool_denied", { ...unchecked, reason: "server_unchecked", errorCode: -31005 }),
    ).toBe(true);
    expect(
      acceptsData("mcp_gateway.tool_denied", {
        ...denied,
        reason: "permission_missing",
        permission: "mcp_gateway/server#sample",
        errorCode: -31001,
      }),
    ).toBe(true);
    expect(
      acceptsData("mcp_gateway.tool_denied", { ...unchecked, reason: "server_unchecked", errorCode: -31004 }),
    ).toBe(false);
    expect(acceptsData("mcp_gateway.tool_denied", { ...denied, errorCode: undefined })).toBe(false);
  });

  it("names only a permission that decides the method", () => {
    const tool = sampleOf("mcp_gateway.tool_called");
    const resource = sampleOf("mcp_gateway.resource_read");

    expect(acceptsData("mcp_gateway.tool_called", { ...tool, permission: "mcp_gateway/gateway#stop" })).toBe(
      false,
    );
    expect(acceptsData("mcp_gateway.tool_called", { ...tool, permission: "mcp_gateway/prompt#get" })).toBe(
      false,
    );
    expect(
      acceptsData("mcp_gateway.resource_read", { ...resource, permission: "mcp_gateway/tool#call" }),
    ).toBe(false);
    expect(
      acceptsData("mcp_gateway.tool_denied", {
        ...sampleOf("mcp_gateway.tool_denied"),
        permission: "mcp_gateway/server#manage",
      }),
    ).toBe(false);
  });

  it("carries old and new values of server limits only as numbers and booleans", () => {
    expect(
      acceptsData("mcp_gateway.server_updated", {
        serverId,
        changedFields: ["callTimeoutMs"],
        limits: { callTimeoutMs: { from: "60s", to: "120s" } },
      }),
    ).toBe(false);
    expect(
      acceptsData("mcp_gateway.server_updated", {
        serverId,
        changedFields: ["url"],
        limits: { url: { from: 1, to: 2 } },
      }),
    ).toBe(false);
  });

  it("compares the audience entry by entry", () => {
    const type = "mcp_gateway.server_registered";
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
    const type = "mcp_gateway.tool_called";
    const data = sampleOf(type);

    expect(acceptsWith(type, data, { ...agent, act: "app_01jh5xclient" })).toBe(true);
    expect(acceptsWith(type, data, { ...pseudonym, act: "app_01jh5xclient" })).toBe(false);
    expect(acceptsWith(type, data, { ...agent, act: "Jane's agent" })).toBe(false);
    expect(
      acceptsWith("mcp_gateway.server_registered", { serverId }, { ...agent, act: "app_01jh5xclient" }),
    ).toBe(false);
  });

  it("requires old and new values exactly when a limit changed", () => {
    const type = "mcp_gateway.server_updated";

    expect(acceptsData(type, { serverId, changedFields: ["callTimeoutMs"] })).toBe(false);
    expect(
      acceptsData(type, {
        serverId,
        changedFields: ["url"],
        limits: { responseSizeBytes: { from: 1, to: 2 } },
      }),
    ).toBe(false);
  });

  it("ties the permission of a completion to its item type, and sampling to calls with rounds", () => {
    const [prompt, resource] = samples["mcp_gateway.completion_requested"] as Record<string, unknown>[];
    const denied = sampleOf("mcp_gateway.completion_denied");

    expect(
      acceptsData("mcp_gateway.completion_requested", {
        ...prompt,
        permission: "mcp_gateway/server#read_resources",
      }),
    ).toBe(false);
    expect(
      acceptsData("mcp_gateway.completion_requested", { ...resource, permission: "mcp_gateway/prompt#get" }),
    ).toBe(false);
    expect(
      acceptsData("mcp_gateway.completion_denied", {
        ...denied,
        reason: "permission_missing",
        permission: "mcp_gateway/server#sample",
        errorCode: -31001,
      }),
    ).toBe(false);
    const { permission: _permission, ...withoutPermission } = sampleOf("mcp_gateway.resource_denied");
    expect(acceptsData("mcp_gateway.resource_denied", withoutPermission)).toBe(false);
  });

  it("accepts only exposed names of ADR 0002 §3.3", () => {
    const tool = sampleOf("mcp_gateway.tool_called");

    expect(acceptsData("mcp_gateway.tool_called", { ...tool, exposedName: "jira.create_issue" })).toBe(false);
    expect(acceptsData("mcp_gateway.tool_called", { ...tool, exposedName: "a".repeat(65) })).toBe(false);
  });

  it("allows observe mode on tool calls only", () => {
    const prompt = sampleOf("mcp_gateway.prompt_retrieved");

    expect(
      accepts(
        eventWith("mcp_gateway.prompt_retrieved", {
          ...prompt,
          decision: "observed",
          reason: "permission_missing",
        }),
      ),
    ).toBe(false);
  });

  it("names the item of a tool or prompt call and never one of a resource", () => {
    const tool = sampleOf("mcp_gateway.tool_called");
    const resource = sampleOf("mcp_gateway.resource_read");

    expect(accepts(eventWith("mcp_gateway.tool_called", { ...tool, itemId: undefined }))).toBe(false);
    expect(accepts(eventWith("mcp_gateway.tool_called", { ...tool, itemId: promptId }))).toBe(false);
    expect(accepts(eventWith("mcp_gateway.tool_called", { ...tool, method: "prompts/get" }))).toBe(false);
    expect(accepts(eventWith("mcp_gateway.resource_read", { ...resource, itemId: toolId }))).toBe(false);
    expect(accepts(eventWith("mcp_gateway.resource_read", { ...resource, exposedName: "x" }))).toBe(false);
  });

  it("carries no client, trace or request id in a call event", () => {
    const tool = sampleOf("mcp_gateway.tool_called");

    for (const field of [
      "clientId",
      "clientName",
      "traceId",
      "principal",
      "credentialKind",
      "requestBytes",
    ]) {
      expect(accepts(eventWith("mcp_gateway.tool_called", { ...tool, [field]: "x" }))).toBe(false);
    }
  });

  it("names the target of a kill switch by scope, and never a person", () => {
    const type = "mcp_gateway.kill_switch_triggered";
    const killSwitchId = createId(idPrefixes.killSwitch);
    const valid = (data: Record<string, unknown>) => accepts(eventWith(type, { killSwitchId, ...data }));

    expect(valid({ scope: "person", serverId })).toBe(false);
    expect(valid({ scope: "person", userId: createId("usr") })).toBe(false);
    expect(valid({ scope: "server" })).toBe(false);
    expect(valid({ scope: "server", serverId, toolId })).toBe(false);
    expect(valid({ scope: "tool", toolId })).toBe(false);
    expect(valid({ scope: "prompt", serverId, toolId })).toBe(false);
  });

  it("checks what a grant is on and to whom", () => {
    const [server, tool] = samples["mcp_gateway.permission_granted"] as Record<string, unknown>[];

    expect(acceptsData("mcp_gateway.permission_granted", { ...tool, access: "sampling" })).toBe(false);
    expect(acceptsData("mcp_gateway.permission_granted", { ...tool, objectId: promptId })).toBe(false);
    expect(
      acceptsData("mcp_gateway.permission_granted", { ...server, objectId: createId(idPrefixes.server) }),
    ).toBe(false);
    expect(acceptsData("mcp_gateway.permission_granted", { ...server, subjectId: createId("usr") })).toBe(
      false,
    );
    expect(acceptsData("mcp_gateway.permission_granted", { ...tool, includeSubteams: true })).toBe(false);
  });

  it("requires a hash unless a definition was removed", () => {
    const type = "mcp_gateway.tool_definition_changed";

    expect(accepts(eventWith(type, { serverId, toolId, change: "changed" }))).toBe(false);
    expect(accepts(eventWith(type, { serverId, toolId, change: "removed", definitionHash: hash }))).toBe(
      false,
    );
    expect(accepts(eventWith(type, { serverId, toolId, change: "added", definitionHash: "abc" }))).toBe(
      false,
    );
  });

  it("rejects an export whose range ends before it starts", () => {
    const type = "mcp_gateway.audit_records_exported";

    expect(
      accepts(eventWith(type, { format: "json", from: time, to: "2026-12-01T00:00:00Z", recordCount: 1 })),
    ).toBe(false);
  });
});

describe("eventAudienceOf", () => {
  it("never addresses a user or a team", () => {
    for (const type of eventTypes) {
      for (const entry of eventAudienceOf(type, tenantId)) {
        expect(entry).toMatchObject({ kind: "permission", resource: `tenant:${tenantId}` });
      }
    }
  });

  it("sends usage to audit readers and re-identifications to their holders", () => {
    expect(audiencePermissionsOf("mcp_gateway.tool_called")).toEqual(["mcp_gateway_read_audit"]);
    expect(audiencePermissionsOf("mcp_gateway.connection_created")).toEqual(["mcp_gateway_read_audit"]);
    expect(audiencePermissionsOf("mcp_gateway.pseudonym_reidentified")).toEqual([
      "mcp_gateway_reidentify_audit",
    ]);
    expect(audiencePermissionsOf("mcp_gateway.kill_switch_triggered")).toEqual([
      "mcp_gateway_use_kill_switch",
    ]);
    expect(audiencePermissionsOf("mcp_gateway.permission_granted")).toEqual(["mcp_gateway_manage_servers"]);
    expect(audiencePermissionsOf("mcp_gateway.server_registered")).toEqual([
      "mcp_gateway_manage_servers",
      "mcp_gateway_approve_servers",
      "mcp_gateway_use_kill_switch",
    ]);
    for (const type of [
      "mcp_gateway.server_approved",
      "mcp_gateway.tool_rejected",
      "mcp_gateway.prompt_approved",
    ] as const) {
      expect(audiencePermissionsOf(type)).toEqual([
        "mcp_gateway_manage_servers",
        "mcp_gateway_approve_servers",
      ]);
    }
  });

  it("uses only permissions the manifest declares", () => {
    const declared = manifest.permissions.map((permission) => `${eventPrefix}_${permission.name}`);
    for (const type of eventTypes) {
      expect(declared).toEqual(expect.arrayContaining([...eventCatalogue[type].audience]));
    }
  });
});

describe("eventCatalogue", () => {
  it("pseudonymises exactly the eight call events and the two connection events", () => {
    const pseudonymous = eventTypes.filter((type) => eventCatalogue[type].actors.includes("pseudonym"));

    expect(pseudonymous.toSorted()).toEqual(
      [
        "tool_called",
        "tool_denied",
        "prompt_retrieved",
        "prompt_denied",
        "resource_read",
        "resource_denied",
        "completion_requested",
        "completion_denied",
        "connection_created",
        "connection_revoked",
      ]
        .map((type) => `${eventPrefix}.${type}`)
        .toSorted(),
    );
  });
});
