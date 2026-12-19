/**
 * SpiceDB name of a tenant-wide permission: `mcp-gateway.read_audit` is
 * `mcp_gateway_read_audit`, as in the composed schema (`tenant#mcp_gateway_read_audit`).
 */
export function spiceDbPermissionNameOf(permission: string): string {
  return permission.replace(/[.-]/gu, "_");
}
