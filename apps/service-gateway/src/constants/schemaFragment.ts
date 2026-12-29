/**
 * The gateway's SpiceDB schema fragment, the `schema` of the
 * manifest. The platform composes it with its own schema. Every definition
 * has `relation tenant: tenant` and every permission ends with
 * `& tenant->member`. Every positive condition is an
 * intersection, so a missing relationship denies access (fail closed);
 * parent links use intersection arrows (`.all()`). No relation takes a
 * wildcard subject (`user:*`), which the platform refuses: a state that
 * holds for everyone (`approved`, `blocked`, `observed`) is a relationship
 * to the tenant's gateway and reaches everyone it admits.
 */
export const schemaFragment = `
/** The gateway of one tenant; its id is the tenant id. blocked is the kill switch for a person: it stops all their requests through the gateway. */
definition gateway/gateway {
  relation tenant: tenant
  relation blocked: user | service_account

  /** May use the gateway and is not stopped: checked on every MCP request. */
  permission admitted = (tenant->gateway_use - blocked) & tenant->member
  /** Stop a person and release them again. Tenant-wide in the first release. */
  permission stop = tenant->gateway_use_kill_switch & tenant->member
  /** Ask for the tool-call totals of a day: only the service account of a service of the installation that the tenant has enabled. The platform alone writes that relation, so no person, team, role or service account of the tenant can hold this. */
  permission count_tool_calls = tenant->service & tenant->member
}

/** An MCP server registered in the gateway, with the grants that cover all its tools, prompts and resources. */
definition gateway/server {
  relation tenant: tenant
  /** Exactly one: the gateway of the server's tenant. Without it the server is unavailable. */
  relation gateway: gateway/gateway
  /** Set while the server is approved, to the gateway of its tenant; removed when it is blocked or its URL changes. */
  relation approved: gateway/gateway
  /** Kill switch for the server, to the gateway of its tenant. */
  relation blocked: gateway/gateway
  /** Observe mode, to the gateway of its tenant: tool calls are evaluated and logged, not enforced. */
  relation observed: gateway/gateway
  /** Grant on every approved tool of the server, including tools added later. */
  relation tool_grantee: user | service_account | team#member | team#all_members
  /** Grant on every approved prompt of the server, including prompts added later. */
  relation prompt_grantee: user | service_account | team#member | team#all_members
  /** Grant on the resources of the server. */
  relation resource_grantee: user | service_account | team#member | team#all_members
  /** Grant to answer sampling requests of the server; nobody holds it until it is granted. */
  relation sampling_grantee: user | service_account | team#member | team#all_members

  /** Approved, not stopped, and the person admitted: the precondition of every MCP operation on the server. */
  permission available = (approved.all(admitted) - blocked->admitted) & gateway.all(admitted) & tenant->member
  /** Observe mode is on, for everyone the gateway admits. */
  permission observing = observed.all(admitted) & gateway.all(admitted) & tenant->member
  /** List and read the server's resources, receive their change notifications and complete their templates. */
  permission read_resources = resource_grantee & available & tenant->member
  /** Pass the server's sampling requests to the person's client. */
  permission sample = sampling_grantee & available & tenant->member
  /** Change the server, its tools, prompts and grants. Tenant-wide in the first release. */
  permission manage = tenant->gateway_manage_servers & tenant->member
  /** Approve the server and its definitions, set observe mode. Tenant-wide in the first release. */
  permission approve = tenant->gateway_approve_servers & tenant->member
  /** Stop and release the server, its tools and prompts. Tenant-wide in the first release. */
  permission stop = tenant->gateway_use_kill_switch & tenant->member
}

/** A tool of a server. */
definition gateway/tool {
  relation tenant: tenant
  /** Exactly one: the server that serves the tool. */
  relation server: gateway/server
  /** Set while the tool's pinned definition is approved, to the gateway of its tenant. */
  relation approved: gateway/gateway
  /** Kill switch for the tool, to the gateway of its tenant. */
  relation blocked: gateway/gateway
  /** Grant on this tool. */
  relation grantee: user | service_account | team#member | team#all_members

  /** Approved and not stopped, on an available server. */
  permission available = (approved.all(admitted) - blocked->admitted) & server.all(available) & tenant->member
  /** Granted and available: the permission evaluated for every tools/call. */
  permission call = (grantee + server.all(tool_grantee)) & available & tenant->member
  /** What the gateway enforces: call, or available while the server is in observe mode. */
  permission admit = (call + (available & server.all(observing))) & tenant->member
}

/** A prompt of a server. */
definition gateway/prompt {
  relation tenant: tenant
  /** Exactly one: the server that serves the prompt. */
  relation server: gateway/server
  /** Set while the prompt's pinned definition is approved, to the gateway of its tenant. */
  relation approved: gateway/gateway
  /** Kill switch for the prompt, to the gateway of its tenant. */
  relation blocked: gateway/gateway
  /** Grant on this prompt. */
  relation grantee: user | service_account | team#member | team#all_members

  /** Approved and not stopped, on an available server. */
  permission available = (approved.all(admitted) - blocked->admitted) & server.all(available) & tenant->member
  /** Granted and available: list and get the prompt and complete its arguments. */
  permission get = (grantee + server.all(prompt_grantee)) & available & tenant->member
}
`.trim();
