import type { IPermission } from "./IPermission.ts";
import type { IPermissionSubject } from "./IPermissionSubject.ts";

/**
 * What `permissions.create` sends: the access, the subject and exactly one
 * of a server or a tool; a tool grant gives `tools` only.
 */
export type IPermissionGrant =
  | {
      readonly access: IPermission["access"];
      readonly subject: IPermissionSubject;
      readonly serverId: string;
      readonly toolId?: never;
    }
  | {
      readonly access: "tools";
      readonly subject: IPermissionSubject;
      readonly toolId: string;
      readonly serverId?: never;
    };
