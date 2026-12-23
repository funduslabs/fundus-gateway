import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IConsoleArea } from "../interfaces/IConsoleArea.ts";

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
  servers: { id: "servers", path: "/servers", permission: PERMISSIONS.manageServers },
  approvals: { id: "approvals", path: "/approvals", permission: PERMISSIONS.approveServers },
  virtualServers: { id: "virtual-servers", path: "/virtual-servers", permission: PERMISSIONS.manageServers },
  access: { id: "access", path: "/access", permission: PERMISSIONS.manageServers },
  killSwitches: { id: "kill-switches", path: "/kill-switches", permission: PERMISSIONS.useKillSwitch },
  audit: { id: "audit", path: "/audit", permission: PERMISSIONS.readAudit },
  settings: { id: "settings", path: "/settings", permission: PERMISSIONS.manageSettings },
} as const satisfies Record<string, IConsoleArea>;
