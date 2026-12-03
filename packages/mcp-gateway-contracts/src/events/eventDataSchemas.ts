import { z } from "zod";
import { idPrefixes } from "../idPrefixes.ts";
import { mcpErrorCodes } from "../mcpErrorCodes.ts";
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

/** The tenant's gateway was provisioned: its id is the event's `tenantId`, so `data` is empty. */
const gatewayProvisionedData = z.strictObject({});

/** The old and the new value of a setting. */
function changeOf<TValue extends z.ZodType>(value: TValue) {
  return z.strictObject({ from: value, to: value });
}

/**
 * A changed server: the names of its changed attributes, and the old and
 * new values of the settings whose change ADR 0002 §7.5 makes visible
 * (call timeout, response size limit, argument validation).
 */
const serverUpdatedData = z
  .strictObject({
    serverId,
    changedFields,
    limits: z
      .strictObject({
        callTimeoutMs: changeOf(z.int().positive()).optional(),
        responseSizeBytes: changeOf(z.int().positive()).optional(),
        argumentValidation: changeOf(z.boolean()).optional(),
      })
      .optional(),
  })
  .superRefine((data, context) => {
    for (const limit of ["callTimeoutMs", "responseSizeBytes", "argumentValidation"] as const) {
      if (data.changedFields.includes(limit) !== (data.limits?.[limit] !== undefined)) {
        context.addIssue({
          code: "custom",
          path: ["limits", limit],
          message: "is required exactly when the limit is a changed field.",
        });
      }
    }
  });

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

/**
 * A person deleted in the platform was erased (`user.deleted`, ADR 0032):
 * counts only, never the user id or the pseudonym, which would pair the
 * pseudonym with the deletion the platform names.
 */
const personErasedData = z.strictObject({
  grantCount: count,
  killSwitchCount: count,
  connectionCount: count,
  reidentificationCount: count,
});

/** The tenant's background work stopped or started again with its license (ADR 0032); the tenant is the event's. */
const backgroundWorkData = z.strictObject({});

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

/** The JSON-RPC code a refusal answers with (ADR 0003 §1, ADR 0002 §9, ADR 0015). */
const REFUSAL_CODES: Record<(typeof REFUSAL_REASONS)[number], number> = {
  permission_missing: mcpErrorCodes.permissionMissing,
  awaiting_approval: mcpErrorCodes.awaitingApproval,
  stopped: mcpErrorCodes.stopped,
  connection_missing: mcpErrorCodes.connectionMissing,
  server_unchecked: mcpErrorCodes.upstreamUnavailable,
  invalid_request: mcpErrorCodes.invalidParams,
  input_refused: mcpErrorCodes.inputRefused,
};

/** The exposed name of a tool or prompt (`jira__create_issue`). */
const exposedName = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/u, "must be an exposed name (ADR 0002 §3.3).");

type ItemType = "tool" | "prompt" | "resource";

/**
 * Fields of the `data` allowlist of ADR 0003 §2.5 for one method: its item
 * types and the per-object permissions a call of it can be decided by.
 */
function callFields<TMethod extends string, TItem extends ItemType, TPermission extends string>(
  method: TMethod,
  itemTypes: readonly [TItem, ...TItem[]],
  permissions: readonly [TPermission, ...TPermission[]],
) {
  return {
    auditRecordId: idSchema(idPrefixes.auditRecord),
    virtualServerId,
    method: z.literal(method),
    itemType: z.enum(itemTypes),
    /** The tool or prompt; absent for resources. */
    itemId: z.string().optional(),
    exposedName: exposedName.optional(),
    permission: z.enum(permissions),
    errorCode: z.int().optional(),
    durationMs: z.int().min(0),
  };
}

/** Item ids and names as the item type requires: present for tools and prompts, absent for resources. */
function checkItem(
  data: {
    itemType: ItemType;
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

/** The permission that decides a completion of each item type (ADR 0001 §3). */
const COMPLETION_PERMISSIONS: Record<ItemType, string> = {
  tool: objectPermissions.toolCall,
  prompt: objectPermissions.promptGet,
  resource: objectPermissions.serverReadResources,
};

/** A completion names the permission of its item type, never one of the other. */
function checkCompletionPermission(
  data: { method: string; itemType: ItemType; permission?: string | undefined },
  context: z.core.$RefinementCtx,
): void {
  const decides = [objectPermissions.promptGet, objectPermissions.serverReadResources] as string[];
  if (
    data.method === "completion/complete" &&
    data.permission !== undefined &&
    decides.includes(data.permission) &&
    data.permission !== COMPLETION_PERMISSIONS[data.itemType]
  ) {
    context.addIssue({
      code: "custom",
      path: ["permission"],
      message: `does not decide a ${data.itemType}.`,
    });
  }
}

/** Per method: its item types and the permissions that decide an admitted call (ADR 0001 §3). */
const TOOL_CALL = {
  method: "tools/call",
  itemTypes: ["tool"],
  permissions: [objectPermissions.toolAdmit, objectPermissions.toolCall],
} as const;
const PROMPT_GET = {
  method: "prompts/get",
  itemTypes: ["prompt"],
  permissions: [objectPermissions.promptGet],
} as const;
const RESOURCE_READ = {
  method: "resources/read",
  itemTypes: ["resource"],
  permissions: [objectPermissions.serverReadResources],
} as const;
const COMPLETION = {
  method: "completion/complete",
  itemTypes: ["prompt", "resource"],
  permissions: [objectPermissions.promptGet, objectPermissions.serverReadResources],
} as const;

/**
 * `data` of a tool call that went through: `decision` `allowed` with
 * `reason` `granted`, or `observed` with `reason` `permission_missing` and
 * `wouldHaveBeenDenied: true` (ADR 0001 §7).
 */
const toolCalledData = z
  .strictObject({
    ...callFields(TOOL_CALL.method, TOOL_CALL.itemTypes, TOOL_CALL.permissions),
    serverId,
    decision: z.enum(["allowed", "observed"]),
    reason: z.enum(["granted", "permission_missing"]),
    wouldHaveBeenDenied: z.literal(true).optional(),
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
    if ((data.wouldHaveBeenDenied === true) !== observed) {
      context.addIssue({
        code: "custom",
        path: ["wouldHaveBeenDenied"],
        message: "must be true when observed and absent otherwise.",
      });
    }
  });

/** `data` of a prompt, resource or completion call that went through: observe mode covers tools only. */
function callAllowedData<TMethod extends string, TItem extends ItemType, TPermission extends string>(call: {
  method: TMethod;
  itemTypes: readonly [TItem, ...TItem[]];
  permissions: readonly [TPermission, ...TPermission[]];
}) {
  return z
    .strictObject({
      ...callFields(call.method, call.itemTypes, call.permissions),
      serverId,
      decision: z.literal("allowed"),
      reason: z.literal("granted"),
      outcome: z.enum(COMPLETED_OUTCOMES),
    })
    .superRefine((data, context) => {
      checkItem(data, context, true);
      checkCompletionPermission(data, context);
    });
}

/**
 * `data` of a refused call: `decision` and `outcome` `denied`, `reason` the
 * refusal and `errorCode` its code. The server, the item and the evaluated
 * permission are absent when the call was refused before they resolved or
 * before SpiceDB was asked (approval or check state in PostgreSQL); a
 * refusal for a missing permission names it. A refusal in a later round of
 * a tool call, prompt or resource read may name `server#sample`; a
 * completion has no rounds (ADR 0002 §5).
 */
function callDeniedData<TMethod extends string, TItem extends ItemType, TPermission extends string>(call: {
  method: TMethod;
  itemTypes: readonly [TItem, ...TItem[]];
  permissions: readonly [TPermission, ...TPermission[]];
}) {
  const permissions = [
    ...call.permissions,
    objectPermissions.gatewayAdmitted,
    ...(call.method === "completion/complete" ? [] : [objectPermissions.serverSample]),
  ] as const;
  return z
    .strictObject({
      ...callFields(call.method, call.itemTypes, permissions),
      serverId: serverId.optional(),
      permission: z.enum(permissions).optional(),
      decision: z.literal("denied"),
      reason: z.enum(REFUSAL_REASONS),
      errorCode: z.int(),
      outcome: z.literal("denied"),
    })
    .superRefine((data, context) => {
      checkItem(data, context, false);
      checkCompletionPermission(data, context);
      if (data.reason === "permission_missing" && data.permission === undefined) {
        context.addIssue({
          code: "custom",
          path: ["permission"],
          message: "is required for permission_missing.",
        });
      }
      if (data.errorCode !== REFUSAL_CODES[data.reason]) {
        context.addIssue({
          code: "custom",
          path: ["errorCode"],
          message: `must be ${REFUSAL_CODES[data.reason]} for ${data.reason}.`,
        });
      }
    });
}

/** `data` schema of every event type, keyed by the type without the prefix. */
export const eventDataSchemas = {
  gateway_provisioned: gatewayProvisionedData,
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
  person_erased: personErasedData,
  background_work_paused: backgroundWorkData,
  background_work_resumed: backgroundWorkData,
  reidentification_requested: reidentificationData,
  reidentification_approved: reidentificationData,
  reidentification_rejected: reidentificationData,
  reidentification_closed: reidentificationClosedData,
  pseudonym_reidentified: pseudonymReidentifiedData,
  tool_called: toolCalledData,
  tool_denied: callDeniedData(TOOL_CALL),
  prompt_retrieved: callAllowedData(PROMPT_GET),
  prompt_denied: callDeniedData(PROMPT_GET),
  resource_read: callAllowedData(RESOURCE_READ),
  resource_denied: callDeniedData(RESOURCE_READ),
  completion_requested: callAllowedData(COMPLETION),
  completion_denied: callDeniedData(COMPLETION),
} as const;
