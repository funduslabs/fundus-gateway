import { z } from "zod";
import { idPrefixes } from "../idPrefixes.ts";
import { objectPermissions } from "../objectPermissions.ts";
import { idSchema } from "./idSchema.ts";

/*
 * The zod schemas of `data`, one per event type (ADR 0001 §9, ADR 0002 §8.3,
 * ADR 0003 §2, §3.6, §6, §7). `data` carries ids, never names, email
 * addresses or free text (ADR G-0012 §9.1): every string is an id, a value
 * of an enumeration, a time, a hash or an attribute name, and every object
 * is strict, so a field that is not listed is rejected.
 */

const serverId = idSchema(idPrefixes.server);
const virtualServerId = idSchema(idPrefixes.virtualServer);
const toolId = idSchema(idPrefixes.tool);
const promptId = idSchema(idPrefixes.prompt);
const approvalId = idSchema(idPrefixes.approval);
const reidentificationId = idSchema(idPrefixes.reidentificationRequest);

/** SHA-256 of a pinned definition, lowercase hex (ADR 0002 §4.2). */
const definitionHash = z.string().regex(/^[0-9a-f]{64}$/u, "must be a SHA-256 hex digest.");

/** Names of the changed attributes of a resource, never their values. */
const changedFields = z
  .array(z.string().regex(/^[a-z][A-Za-z0-9]{0,63}$/u, "must be an attribute name."))
  .min(1);

/** A time with offset, as `occurredAt`. */
const time = z.iso.datetime({ offset: true });

/** A count of records. */
const count = z.int().min(0);

const serverData = z.strictObject({ serverId });

const serverUpdatedData = z.strictObject({ serverId, changedFields });

const serverApprovedData = z.strictObject({
  serverId,
  /** The approval request, absent when the registering principal approved on registration. */
  approvalId: approvalId.optional(),
  /** Requester and approver are the same principal (FUN-69). */
  selfApproved: z.boolean(),
});

const serverRejectedData = z.strictObject({ serverId, approvalId: approvalId.optional() });

const serverCredentialsChangedData = z.strictObject({
  serverId,
  /** How the target system is reached from now on; never a secret or a reference to one. */
  credentialKind: z.enum(["personal", "shared", "none"]),
});

const serverObserveModeChangedData = z.strictObject({ serverId, observed: z.boolean() });

/** What happened to a pinned definition (ADR 0002 §4.3); a removed one has no hash. */
const definitionChange = {
  change: z.enum(["added", "changed", "removed"]),
  definitionHash: definitionHash.optional(),
};

/** Requires the hash unless the definition was removed. */
function hashMatchesChange(data: { change: string; definitionHash?: string | undefined }): boolean {
  return (data.change === "removed") === (data.definitionHash === undefined);
}

const hashRule = {
  message: "is required unless the definition was removed, and absent then.",
  path: ["definitionHash"],
};

const toolDefinitionChangedData = z
  .strictObject({ serverId, toolId, ...definitionChange })
  .refine(hashMatchesChange, hashRule);

const promptDefinitionChangedData = z
  .strictObject({ serverId, promptId, ...definitionChange })
  .refine(hashMatchesChange, hashRule);

/** The decision on one pinned definition. */
const toolDecidedData = z.strictObject({
  serverId,
  toolId,
  definitionHash,
  approvalId: approvalId.optional(),
});

const promptDecidedData = z.strictObject({
  serverId,
  promptId,
  definitionHash,
  approvalId: approvalId.optional(),
});

const virtualServerData = z.strictObject({ virtualServerId });

const virtualServerUpdatedData = z.strictObject({ virtualServerId, changedFields });

/** Subject types of a grant and the prefix of their ids (ADR 0001 §5). */
const SUBJECT_PREFIXES = { user: "usr", service_account: "sac", team: "tea" } as const;

/** What a grant on each object type may give (ADR 0001 §4). */
const GRANTABLE_ACCESS = {
  server: ["tools", "prompts", "resources", "sampling"],
  tool: ["tools"],
  prompt: ["prompts"],
} as const;

/** Prefix of the id of each object type a grant is on. */
const OBJECT_PREFIXES = {
  server: idPrefixes.server,
  tool: idPrefixes.tool,
  prompt: idPrefixes.prompt,
} as const;

/**
 * A grant (ADR 0001 §4, §5). It names its grantee: granting is an
 * administrative action (ADR 0003 §2.8).
 */
const permissionData = z
  .strictObject({
    permissionId: idSchema(idPrefixes.permission),
    /** The server of the object; for a server grant the object itself. */
    serverId,
    objectType: z.enum(["server", "tool", "prompt"]),
    objectId: z.string(),
    access: z.enum(["tools", "prompts", "resources", "sampling"]),
    subjectType: z.enum(["user", "service_account", "team"]),
    subjectId: z.string(),
    /** A team grant reaches the members of its subteams too (`team#all_members`). */
    includeSubteams: z.boolean(),
  })
  .superRefine((data, context) => {
    if (!idSchema(OBJECT_PREFIXES[data.objectType]).safeParse(data.objectId).success) {
      context.addIssue({
        code: "custom",
        path: ["objectId"],
        message: `must be the id of a ${data.objectType}.`,
      });
    }
    if (data.objectType === "server" && data.objectId !== data.serverId) {
      context.addIssue({
        code: "custom",
        path: ["objectId"],
        message: "must be serverId for a server grant.",
      });
    }
    if (!(GRANTABLE_ACCESS[data.objectType] as readonly string[]).includes(data.access)) {
      context.addIssue({
        code: "custom",
        path: ["access"],
        message: `cannot be granted on a ${data.objectType}.`,
      });
    }
    if (!idSchema(SUBJECT_PREFIXES[data.subjectType]).safeParse(data.subjectId).success) {
      context.addIssue({
        code: "custom",
        path: ["subjectId"],
        message: `must be the id of a ${data.subjectType}.`,
      });
    }
    if (data.includeSubteams && data.subjectType !== "team") {
      context.addIssue({ code: "custom", path: ["includeSubteams"], message: "applies to teams only." });
    }
  });

/**
 * A kill switch (ADR 0001 §6). A person kill switch does not name the
 * person: the event carries its id and scope only, and the person is read
 * through the kill-switch API (ADR 0003 §2.3). No reason text.
 */
const killSwitchData = z
  .strictObject({
    killSwitchId: idSchema(idPrefixes.killSwitch),
    scope: z.enum(["server", "tool", "prompt", "person"]),
    /** The stopped server, or the server of the stopped tool or prompt. */
    serverId: serverId.optional(),
    toolId: toolId.optional(),
    promptId: promptId.optional(),
  })
  .superRefine((data, context) => {
    const expected = {
      server: { serverId: true, toolId: false, promptId: false },
      tool: { serverId: true, toolId: true, promptId: false },
      prompt: { serverId: true, toolId: false, promptId: true },
      person: { serverId: false, toolId: false, promptId: false },
    }[data.scope];
    for (const [field, required] of Object.entries(expected)) {
      if ((data[field as keyof typeof expected] !== undefined) !== required) {
        context.addIssue({
          code: "custom",
          path: [field],
          message: required
            ? `is required for scope ${data.scope}.`
            : `must be absent for scope ${data.scope}.`,
        });
      }
    }
  });

/** A person connected or disconnected their account; pseudonymised, without the connection's id (ADR 0003 §2.4). */
const connectionData = z.strictObject({ serverId });

/** An export: the time range and the number of records, without the other filters (ADR 0003 §7). */
const auditRecordsExportedData = z
  .strictObject({ format: z.enum(["json", "ocsf"]), from: time, to: time, recordCount: count })
  .refine((data) => Date.parse(data.from) <= Date.parse(data.to), {
    message: "must not be before from.",
    path: ["to"],
  });

/** One batch of the retention job: the cutoff and the three counts (ADR 0003 §6). */
const auditRecordsExpiredData = z.strictObject({
  cutoff: time,
  recordCount: count,
  reidentificationCount: count,
  pseudonymCount: count,
});

/** The purge after `license.data_purge_due` (ADR 0003 §5.3): one event, none per record. */
const tenantDataPurgedData = z.strictObject({ dataRetainedUntil: time });

/** A re-identification and its approval; never the pseudonym, record ids, reason or comment (ADR 0003 §3.6). */
const reidentificationData = z.strictObject({ reidentificationId, approvalId });

const reidentificationClosedData = z.strictObject({
  reidentificationId,
  approvalId,
  reason: z.enum(["expired", "not_revealed", "subject_erased", "restored"]),
});

/** A reveal carries only the approval id (ADR 0003 §3.6). */
const pseudonymReidentifiedData = z.strictObject({ approvalId });

/** Outcomes of a call that was not refused (ADR 0002 §8.4). */
const COMPLETED_OUTCOMES = ["succeeded", "failed", "timed_out", "cancelled", "abandoned", "unknown"] as const;

/** Reasons of a refusal (ADR 0003 §1). */
const REFUSAL_REASONS = [
  "permission_missing",
  "awaiting_approval",
  "stopped",
  "server_unchecked",
  "connection_missing",
  "invalid_request",
  "input_refused",
] as const;

/** The exposed name of a tool or prompt (`jira__create_issue`). */
const exposedName = z.string().regex(/^[A-Za-z0-9_.-]{1,128}$/u, "must be an exposed name.");

/** What a call event is about: its method and item (ADR 0003 §2.5). */
interface CallItem {
  method: "tools/call" | "prompts/get" | "resources/read" | "completion/complete";
  itemTypes: readonly ("tool" | "prompt" | "resource")[];
}

/** Fields of the `data` allowlist of ADR 0003 §2.5 that do not depend on the decision. */
function callFields(item: CallItem) {
  return {
    auditRecordId: idSchema(idPrefixes.auditRecord),
    virtualServerId,
    method: z.literal(item.method),
    itemType: z.enum(item.itemTypes as ["tool" | "prompt" | "resource"]),
    /** The tool or prompt; absent for resources. */
    itemId: z.string().optional(),
    exposedName: exposedName.optional(),
    permission: z.enum(Object.values(objectPermissions) as [string, ...string[]]),
    errorCode: z.int().optional(),
    durationMs: z.int().min(0),
  };
}

/** Item ids and names as the item type requires: present for tools and prompts, absent for resources. */
function checkItem(
  data: {
    itemType: "tool" | "prompt" | "resource";
    itemId?: string | undefined;
    exposedName?: string | undefined;
  },
  context: z.core.$RefinementCtx,
  resolved: boolean,
): void {
  if (data.itemType === "resource") {
    for (const field of ["itemId", "exposedName"] as const) {
      if (data[field] !== undefined) {
        context.addIssue({ code: "custom", path: [field], message: "must be absent for a resource." });
      }
    }
    return;
  }
  const prefix = data.itemType === "tool" ? idPrefixes.tool : idPrefixes.prompt;
  if (data.itemId === undefined ? resolved : !idSchema(prefix).safeParse(data.itemId).success) {
    context.addIssue({ code: "custom", path: ["itemId"], message: `must be the id of a ${data.itemType}.` });
  }
  if (data.exposedName === undefined && resolved) {
    context.addIssue({
      code: "custom",
      path: ["exposedName"],
      message: `is required for a ${data.itemType}.`,
    });
  }
}

/**
 * `data` of a call that went through: `decision` `allowed` with `reason`
 * `granted`, or, for `tools/call` only, `observed` with `reason`
 * `permission_missing` and `wouldHaveBeenDenied: true` (ADR 0001 §7).
 */
function callAllowedData(item: CallItem) {
  const observable = item.method === "tools/call";
  return z
    .strictObject({
      ...callFields(item),
      serverId,
      decision: z.enum(observable ? ["allowed", "observed"] : ["allowed"]),
      reason: z.enum(observable ? ["granted", "permission_missing"] : ["granted"]),
      ...(observable ? { wouldHaveBeenDenied: z.literal(true).optional() } : {}),
      outcome: z.enum(COMPLETED_OUTCOMES),
    })
    .superRefine((data, context) => {
      checkItem(data, context, true);
      const observed = data.decision === "observed";
      if ((data.reason === "permission_missing") !== observed) {
        context.addIssue({
          code: "custom",
          path: ["reason"],
          message: "must be permission_missing when observed and granted otherwise.",
        });
      }
      if (observable && ("wouldHaveBeenDenied" in data && data.wouldHaveBeenDenied === true) !== observed) {
        context.addIssue({
          code: "custom",
          path: ["wouldHaveBeenDenied"],
          message: "must be true when observed and absent otherwise.",
        });
      }
    });
}

/**
 * `data` of a refused call: `decision` and `outcome` `denied`, `reason` the
 * refusal. The server and the item are absent when the call was refused
 * before they resolved (ADR 0003 §1).
 */
function callDeniedData(item: CallItem) {
  return z
    .strictObject({
      ...callFields(item),
      serverId: serverId.optional(),
      decision: z.literal("denied"),
      reason: z.enum(REFUSAL_REASONS),
      outcome: z.literal("denied"),
    })
    .superRefine((data, context) => checkItem(data, context, false));
}

const toolCall: CallItem = { method: "tools/call", itemTypes: ["tool"] };
const promptGet: CallItem = { method: "prompts/get", itemTypes: ["prompt"] };
const resourceRead: CallItem = { method: "resources/read", itemTypes: ["resource"] };
const completion: CallItem = { method: "completion/complete", itemTypes: ["prompt", "resource"] };

/** `data` schema of every event type, keyed by the type without the prefix. */
export const eventDataSchemas = {
  server_registered: serverData,
  server_updated: serverUpdatedData,
  server_credentials_changed: serverCredentialsChangedData,
  server_removed: serverData,
  server_approved: serverApprovedData,
  server_rejected: serverRejectedData,
  server_blocked: serverData,
  server_unblocked: serverData,
  server_observe_mode_changed: serverObserveModeChangedData,
  tool_definition_changed: toolDefinitionChangedData,
  tool_approved: toolDecidedData,
  tool_rejected: toolDecidedData,
  prompt_definition_changed: promptDefinitionChangedData,
  prompt_approved: promptDecidedData,
  prompt_rejected: promptDecidedData,
  virtual_server_created: virtualServerData,
  virtual_server_updated: virtualServerUpdatedData,
  virtual_server_deleted: virtualServerData,
  permission_granted: permissionData,
  permission_revoked: permissionData,
  kill_switch_triggered: killSwitchData,
  kill_switch_released: killSwitchData,
  connection_created: connectionData,
  connection_revoked: connectionData,
  audit_records_exported: auditRecordsExportedData,
  audit_records_expired: auditRecordsExpiredData,
  tenant_data_purged: tenantDataPurgedData,
  reidentification_requested: reidentificationData,
  reidentification_approved: reidentificationData,
  reidentification_rejected: reidentificationData,
  reidentification_closed: reidentificationClosedData,
  pseudonym_reidentified: pseudonymReidentifiedData,
  tool_called: callAllowedData(toolCall),
  tool_denied: callDeniedData(toolCall),
  prompt_retrieved: callAllowedData(promptGet),
  prompt_denied: callDeniedData(promptGet),
  resource_read: callAllowedData(resourceRead),
  resource_denied: callDeniedData(resourceRead),
  completion_requested: callAllowedData(completion),
  completion_denied: callDeniedData(completion),
} as const;
