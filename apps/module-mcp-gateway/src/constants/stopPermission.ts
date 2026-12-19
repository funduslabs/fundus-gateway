import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";

/**
 * `mcp-gateway.use_kill_switch`, which alone reads, triggers and releases
 * kill switches. A name of its own, since the React lint takes
 * `permissions.useKillSwitch` for a hook.
 */
// oxlint-disable-next-line react/rules-of-hooks -- a permission's name, not a hook
export const stopPermission: string = PERMISSIONS.useKillSwitch;
