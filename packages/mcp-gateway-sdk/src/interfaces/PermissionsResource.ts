import type { IResult } from "@fundusstack/core";
import type { ApiError, ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { CreatePermissionOptions } from "./CreatePermissionOptions.ts";
import type { Permission } from "./Permission.ts";
import type { PermissionFilter } from "./PermissionFilter.ts";
import type { PermissionGrant } from "./PermissionGrant.ts";
import type { DeletePermissionOptions } from "./DeletePermissionOptions.ts";
import type { ToolPermissionCheck } from "./ToolPermissionCheck.ts";
import type { ToolPermissionSubject } from "./ToolPermissionSubject.ts";
import type { VersionedPermission } from "./VersionedPermission.ts";

/**
 * The tenant's grants, `/v1/permissions`: relationships in SpiceDB shown as
 * resources, read and changed with `mcp-gateway.manage_servers`. `list` and
 * `page` take `{ filter?, sort?, pageSize? }`; sort field `createdAt`.
 */
export interface PermissionsResource extends ListOperations<SortedListInput<PermissionFilter>, Permission> {
  /**
   * `POST /v1/permissions`: grants access to a server or tool; resolves once
   * it is in effect. `404` for a server or tool the caller does not manage,
   * `409` `permission_exists`, `422` `subject_not_found`, `503`
   * `relationships_not_applied` when it is stored but not applied yet.
   */
  readonly create: (
    grant: PermissionGrant,
    options?: CreatePermissionOptions,
  ) => Promise<IResult<VersionedPermission, ApiError>>;
  /** `GET /v1/permissions/{id}`: one grant with its `ETag`. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<VersionedPermission, ApiError>>;
  /**
   * `DELETE /v1/permissions/{id}`: revokes it with `If-Match`; resolves once
   * the revoked relationship no longer counts. `503` leaves it `revoking`;
   * revoking it again with its current `etag` queues the deletion again.
   */
  readonly delete: (id: string, options: DeletePermissionOptions) => Promise<IResult<void, ApiError>>;
  /** `GET /v1/tools/{id}/permission-check`: whether the subject may call the tool now, and why not. */
  readonly checkTool: (
    toolId: string,
    subject: ToolPermissionSubject,
    options?: RequestOptions,
  ) => Promise<IResult<ToolPermissionCheck, ApiError>>;
}
