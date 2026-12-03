import { permissions } from "@funduslabs/mcp-gateway-contracts";

/** An area of the console: one page below `/mcp-gateway` and its sidebar entry. */
export interface ConsoleArea {
  /** The `id` of its navigation entry in the manifest. */
  readonly id: string;
  /** Path below `/mcp-gateway`, as in the manifest's navigation. */
  readonly path: string;
  /** Tenant-wide permission the area needs besides `mcp_gateway.use`; absent: none. */
  readonly permission?: string;
}

/**
 * The areas of the console, in sidebar order. The manifest's navigation
 * (`@funduslabs/mcp-gateway-contracts`) lists the same ids, paths and
 * permissions, which a test checks. Permissions only hide: the service
 * enforces every one (ADR G-0016 §4.5).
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
