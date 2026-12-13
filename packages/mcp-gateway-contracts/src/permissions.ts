/**
 * The gateway's tenant-wide permissions (ADR 0001 §1), named
 * `mcp_gateway.<verb>_<noun>`. They are given through roles in the
 * platform; in the composed SpiceDB schema each is
 * `tenant#mcp_gateway_<verb>_<noun>`. `use` is implicit: the platform adds
 * it, and the gateway checks it on every request. The manifest declares the
 * others with their labels.
 */
export const permissions = {
  /** Use the gateway at all; every MCP request needs it. */
  use: "mcp_gateway.use",
  /** Register, change and remove servers and virtual servers, and grant and revoke access. */
  manageServers: "mcp_gateway.manage_servers",
  /** Approve or reject servers and tool or prompt definitions, and switch observe mode. */
  approveServers: "mcp_gateway.approve_servers",
  /** Read and export the pseudonymised audit log. */
  readAudit: "mcp_gateway.read_audit",
  /** Request or approve a re-identification (four eyes, ADR 0003). */
  reidentifyAudit: "mcp_gateway.reidentify_audit",
  /** Stop and release a server, tool, prompt or person. */
  useKillSwitch: "mcp_gateway.use_kill_switch",
} as const;
