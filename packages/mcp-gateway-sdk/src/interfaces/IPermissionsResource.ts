import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { ICreatePermissionArgs } from "./ICreatePermissionArgs.ts";
import type { IPermission } from "./IPermission.ts";
import type { IPermissionFilter } from "./IPermissionFilter.ts";
import type { IPermissionGrant } from "./IPermissionGrant.ts";
import type { IDeletePermissionArgs } from "./IDeletePermissionArgs.ts";
import type { IToolPermissionCheck } from "./IToolPermissionCheck.ts";
import type { IToolPermissionSubject } from "./IToolPermissionSubject.ts";
import type { IVersionedPermission } from "./IVersionedPermission.ts";

/**
 * The tenant's grants, `/v1/permissions`: relationships in SpiceDB shown as
 * resources, read and changed with `mcp-gateway.manage_servers`. `list` and
 * `page` take `{ filter?, sort?, pageSize? }`; sort field `createdAt`.
 */
export interface IPermissionsResource extends IListOperations<
  ISortedListSelection<IPermissionFilter>,
  IPermission
> {
  /**
   * `POST /v1/permissions`: grants access to a server or tool; resolves once
   * it is in effect. `404` for a server or tool the caller does not manage,
   * `409` `permission_exists`, `422` `subject_not_found`, `503`
   * `relationships_not_applied` when it is stored but not applied yet.
   */
  readonly create: (
    grant: IPermissionGrant,
    options?: ICreatePermissionArgs,
  ) => Promise<IResult<IVersionedPermission, IApiError>>;
  /** `GET /v1/permissions/{id}`: one grant with its `ETag`. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<IVersionedPermission, IApiError>>;
  /**
   * `DELETE /v1/permissions/{id}`: revokes it with `If-Match`; resolves once
   * the revoked relationship no longer counts. `503` leaves it `revoking`;
   * revoking it again with its current `etag` queues the deletion again.
   */
  readonly delete: (id: string, options: IDeletePermissionArgs) => Promise<IResult<void, IApiError>>;
  /** `GET /v1/tools/{id}/permission-check`: whether the subject may call the tool now, and why not. */
  readonly checkTool: (
    toolId: string,
    subject: IToolPermissionSubject,
    options?: IRequestSettings,
  ) => Promise<IResult<IToolPermissionCheck, IApiError>>;
}
