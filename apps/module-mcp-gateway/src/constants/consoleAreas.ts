import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { ConsoleArea } from "../interfaces/ConsoleArea.ts";

/**
 * The areas of the console, in sidebar order. The manifest's navigation
 * (`@fundusstack/mcp-gateway-contracts`) lists the same ids, paths and
 * permissions, which a test checks. Permissions only hide: the service
 * enforces every one.
 */
export const consoleAreas = {
  overview: { id: "overview", path: "/" },
  catalog: { id: "catalog", path: "/catalog" },
  connections: { id: "connections", path: "/connections" },
  servers: { id: "servers", path: "/servers", permission: permissions.manageServers },
  approvals: { id: "approvals", path: "/approvals", permission: permissions.approveServers },
  virtualServers: { id: "virtual-servers", path: "/virtual-servers", permission: permissions.manageServers },
  access: { id: "access", path: "/access", permission: permissions.manageServers },
  killSwitches: { id: "kill-switches", path: "/kill-switches", permission: permissions.useKillSwitch },
  audit: { id: "audit", path: "/audit", permission: permissions.readAudit },
} as const satisfies Record<string, ConsoleArea>;
