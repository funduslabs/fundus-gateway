import type { Permission } from "./Permission.ts";
import type { PermissionSubject } from "./PermissionSubject.ts";

/**
 * What `permissions.create` sends: the access, the subject and exactly one
 * of a server or a tool; a tool grant gives `tools` only.
 */
export type PermissionGrant =
  | {
      readonly access: Permission["access"];
      readonly subject: PermissionSubject;
      readonly serverId: string;
      readonly toolId?: never;
    }
  | {
      readonly access: "tools";
      readonly subject: PermissionSubject;
      readonly toolId: string;
      readonly serverId?: never;
    };
