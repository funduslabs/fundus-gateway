import { PlatformProvider, usePlatform } from "@funduslabs/module-sdk";
import { Outlet } from "@tanstack/react-router";
import { useMemo } from "react";

/** Prefix of the gateway's permissions on a platform from before `<slug>.<name>` (`fundus-platform` 0.2). */
const EARLIER_PREFIX = "mcp_gateway.";

/** `mcp-gateway.manage_servers` as such a platform names it: `mcp_gateway.manage_servers`. */
function earlierNameOf(permission: string): string {
  return permission.replace(/^mcp-gateway\./u, EARLIER_PREFIX);
}

/**
 * Gives the pages below it the platform of the host, whose permissions
 * also answer the gateway's `mcp-gateway.<name>` when the platform still
 * names them `mcp_gateway.<name>`, so the console works on both until the
 * gateway requires a platform that names them by slug (FUN-279).
 */
export function CurrentPermissionNames() {
  const platform = usePlatform();
  const current = useMemo(
    () => ({
      ...platform,
      permissions: {
        has: (permission: string) =>
          platform.permissions.has(permission) || platform.permissions.has(earlierNameOf(permission)),
      },
    }),
    [platform],
  );
  return (
    <PlatformProvider platform={current}>
      <Outlet />
    </PlatformProvider>
  );
}
