/**
 * The gateway's tenant-wide permissions, named
 * `mcp-gateway.<verb>_<noun>` (`<slug>.<name>`). They are given through roles in the
 * platform; in the composed SpiceDB schema each is
 * `tenant#mcp_gateway_<verb>_<noun>` (`spiceDbPermissionNameOf`). `use` is implicit: the platform adds
 * it, and the gateway checks it on every request. The manifest declares the
 * others with their labels.
 */
export const PERMISSIONS = {
  /** Use the gateway at all; every MCP request needs it. */
  use: "mcp-gateway.use",
  /** Register, change and remove servers and virtual servers, and grant and revoke access. */
  manageServers: "mcp-gateway.manage_servers",
  /** Approve or reject servers and tool or prompt definitions, and switch observe mode. */
  approveServers: "mcp-gateway.approve_servers",
  /** Read and export the pseudonymised audit log. */
  readAudit: "mcp-gateway.read_audit",
  /** Request or approve a re-identification (four eyes); only people hold it. */
  reidentifyAudit: "mcp-gateway.reidentify_audit",
  /** Connect one's own account at a server that needs a connection per person; only people hold it. */
  connectAccounts: "mcp-gateway.connect_accounts",
  /** Stop and release a server, tool, prompt or person. */
  useKillSwitch: "mcp-gateway.use_kill_switch",
  /** Change the tenant's gateway settings, such as the second person for server approvals; no other permission includes it. */
  manageSettings: "mcp-gateway.manage_settings",
} as const;
