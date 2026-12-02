import type { Permission } from "./Permission.ts";

/** The `filter[…]` of `permissions.list`; list values match any of them. */
export interface PermissionFilter {
  /** Server ids: grants on the server and on its tools. */
  readonly server?: readonly string[];
  /** Tool ids. */
  readonly tool?: readonly string[];
  /** User, service account or team ids: grants to them directly. */
  readonly subject?: readonly string[];
  /** Accesses. */
  readonly access?: readonly Permission["access"][];
}
