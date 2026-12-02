/**
 * What a grant gives (ADR 0001 §4): the tools, prompts or resources of a
 * server, or answering its sampling requests. A grant on a tool gives
 * `tools` only.
 */
export const accesses = ["tools", "prompts", "resources", "sampling"] as const;

/** Who can call a tool: the subjects of an effective check. */
export const callerTypes = ["user", "service_account"] as const;

/** The relation of a server grant in the schema fragment, by access (ADR 0001 §2). */
export const serverGrantRelations = {
  tools: "tool_grantee",
  prompts: "prompt_grantee",
  resources: "resource_grantee",
  sampling: "sampling_grantee",
} as const satisfies Record<(typeof accesses)[number], string>;

/** The relation of a tool grant in the schema fragment. */
export const toolGrantRelation = "grantee";

/**
 * Where a grant stands: `active`, or `revoking` from the revocation until
 * SpiceDB confirmed the deletion of its relationship.
 */
export const grantStatuses = ["active", "revoking"] as const;

/**
 * The type under which a revocation is queued in the outbox
 * (`permissions/grant:<id>`): its ZedToken store deletes the grant once
 * SpiceDB confirmed the deletion.
 */
export const grantRecordType = "permissions/grant";
