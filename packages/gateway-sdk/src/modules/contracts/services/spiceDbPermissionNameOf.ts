/**
 * SpiceDB name of a tenant-wide permission: `gateway.read_audit` is
 * `gateway_read_audit`, as in the composed schema (`tenant#gateway_read_audit`).
 *
 * @param permission - A tenant-wide permission of `PERMISSIONS`, `<slug>.<name>`.
 * @returns The permission's name in the composed SpiceDB schema.
 */
export function spiceDbPermissionNameOf(permission: string): string {
  return permission.replace(/[.-]/gu, "_");
}
