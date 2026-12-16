/**
 * The MCP URL clients connect to: `https://<tenant-host>/api/mcp-gateway/v1/mcp/<slug>`.
 * @param tenantOrigin The origin of the tenant's platform.
 * @param slug The virtual server's URL name.
 * @returns The MCP URL.
 */
export function mcpUrlOf(tenantOrigin: string, slug: string): string {
  return `${tenantOrigin}/api/mcp-gateway/v1/mcp/${encodeURIComponent(slug)}`;
}
