import { z } from "zod";
import { idSchema } from "./idSchema.ts";

/*
 * The zod schemas of `data`, one per event type. `data` carries ids, never names, email
 * addresses or free text: every string is an id, a value
 * of an enumeration, a time, a hash or an attribute name, and every object
 * is strict, so a field that is not listed is rejected.
 */

/** The id of a resource of the gateway, a UUIDv7. */
const resourceId = () => z.uuidv7("must be a UUIDv7.");

const serverId = resourceId();
const virtualServerId = resourceId();
const toolId = resourceId();
const promptId = resourceId();
const approvalId = resourceId();
const reidentificationId = resourceId();

/** SHA-256 of a pinned definition, lowercase hex. */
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
 * new values of the settings whose change is made visible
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

/** What happened to a pinned definition; a removed one has no hash. */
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

/** Subject types of a grant and the prefix of their ids. */
const SUBJECT_PREFIXES = { user: "usr", service_account: "sac", team: "tea" } as const;

/** What a grant on each object type may give. */
const GRANTABLE_ACCESS = {
  server: ["tools", "prompts", "resources", "sampling"],
  tool: ["tools"],
  prompt: ["prompts"],
} as const;

/**
 * A grant. It names its grantee: granting is an
 * administrative action.
 */
const permissionData = z
  .strictObject({
    permissionId: resourceId(),
    /** The server of the object; for a server grant the object itself. */
    serverId,
    objectType: z.enum(["server", "tool", "prompt"]),
    objectId: resourceId(),
    access: z.enum(["tools", "prompts", "resources", "sampling"]),
    subjectType: z.enum(["user", "service_account", "team"]),
    subjectId: z.string(),
    /** A team grant reaches the members of its subteams too (`team#all_members`). */
    includeSubteams: z.boolean(),
  })
  .superRefine((data, context) => {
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
 * A kill switch. A person kill switch does not name the
 * person: the event carries its id and scope only, and the person is read
 * through the kill-switch API. No reason text.
 */
const killSwitchData = z
  .strictObject({
    killSwitchId: resourceId(),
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

/** A person connected or disconnected their account; pseudonymised, without the connection's id. */
const connectionData = z.strictObject({ serverId });

/** An export: the time range and the number of records, without the other filters. */
const auditRecordsExportedData = z
  .strictObject({ format: z.enum(["json", "ocsf"]), from: time, to: time, recordCount: count })
  .refine((data) => Date.parse(data.from) <= Date.parse(data.to), {
    message: "must not be before from.",
    path: ["to"],
  });

/** One batch of the retention job: the cutoff and the three counts. */
const auditRecordsExpiredData = z.strictObject({
  cutoff: time,
  recordCount: count,
  reidentificationCount: count,
  pseudonymCount: count,
});

/** The purge after `license.data_purge_due`: one event, none per record. */
const tenantDataPurgedData = z.strictObject({ dataRetainedUntil: time });

/**
 * A person deleted in the platform was erased (`user.deleted`):
 * counts only, never the user id or the pseudonym, which would pair the
 * pseudonym with the deletion the platform names.
 */
const personErasedData = z.strictObject({
  grantCount: count,
  killSwitchCount: count,
  connectionCount: count,
  reidentificationCount: count,
});

/** The tenant's background work stopped or started again with its license; the tenant is the event's. */
const backgroundWorkData = z.strictObject({});

/** A re-identification and its approval; never the pseudonym, record ids, reason or comment. */
const reidentificationData = z.strictObject({ reidentificationId, approvalId });

const reidentificationClosedData = z.strictObject({
  reidentificationId,
  approvalId,
  reason: z.enum(["expired", "not_revealed", "subject_erased", "restored"]),
});

/** A reveal carries only the approval id. */
const pseudonymReidentifiedData = z.strictObject({ approvalId });

/** `data` schema of every event type, keyed by the type. */
export const eventDataSchemas = {
  "mcp-gateway.gateway.provisioned": gatewayProvisionedData,
  "mcp-gateway.server.registered": serverData,
  "mcp-gateway.server.updated": serverUpdatedData,
  "mcp-gateway.server.credentials_changed": serverCredentialsChangedData,
  "mcp-gateway.server.removed": serverData,
  "mcp-gateway.server.approved": serverApprovedData,
  "mcp-gateway.server.rejected": serverRejectedData,
  "mcp-gateway.server.blocked": serverData,
  "mcp-gateway.server.unblocked": serverData,
  "mcp-gateway.server.observe_mode_changed": serverObserveModeChangedData,
  "mcp-gateway.tool.definition_changed": toolDefinitionChangedData,
  "mcp-gateway.tool.approved": toolDecidedData,
  "mcp-gateway.tool.rejected": toolDecidedData,
  "mcp-gateway.prompt.definition_changed": promptDefinitionChangedData,
  "mcp-gateway.prompt.approved": promptDecidedData,
  "mcp-gateway.prompt.rejected": promptDecidedData,
  "mcp-gateway.virtual_server.created": virtualServerData,
  "mcp-gateway.virtual_server.updated": virtualServerUpdatedData,
  "mcp-gateway.virtual_server.deleted": virtualServerData,
  "mcp-gateway.permission.granted": permissionData,
  "mcp-gateway.permission.revoked": permissionData,
  "mcp-gateway.kill_switch.triggered": killSwitchData,
  "mcp-gateway.kill_switch.released": killSwitchData,
  "mcp-gateway.connection.created": connectionData,
  "mcp-gateway.connection.revoked": connectionData,
  "mcp-gateway.audit_records.exported": auditRecordsExportedData,
  "mcp-gateway.audit_records.expired": auditRecordsExpiredData,
  "mcp-gateway.tenant_data.purged": tenantDataPurgedData,
  "mcp-gateway.person.erased": personErasedData,
  "mcp-gateway.background_work.paused": backgroundWorkData,
  "mcp-gateway.background_work.resumed": backgroundWorkData,
  "mcp-gateway.reidentification.requested": reidentificationData,
  "mcp-gateway.reidentification.approved": reidentificationData,
  "mcp-gateway.reidentification.rejected": reidentificationData,
  "mcp-gateway.reidentification.closed": reidentificationClosedData,
  "mcp-gateway.pseudonym.reidentified": pseudonymReidentifiedData,
} as const;
