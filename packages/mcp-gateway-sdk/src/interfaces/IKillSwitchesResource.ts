import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { IKillSwitch } from "./IKillSwitch.ts";
import type { IKillSwitchFilter } from "./IKillSwitchFilter.ts";
import type { IKillSwitchTrigger } from "./IKillSwitchTrigger.ts";
import type { ICreateKillSwitchArgs } from "./ICreateKillSwitchArgs.ts";
import type { IVersionedKillSwitch } from "./IVersionedKillSwitch.ts";

/**
 * The tenant's kill switches, `/v1/kill-switches`: stopping a server, a
 * tool or a person at once, read and changed with
 * `mcp-gateway.use_kill_switch`. `list` and `page` take `{ filter?, sort?,
 * pageSize? }`; sort field `triggeredAt`, newest first by default.
 */
export interface IKillSwitchesResource extends IListOperations<
  ISortedListSelection<IKillSwitchFilter>,
  IKillSwitch
> {
  /**
   * `POST /v1/kill-switches`: stops the target with a reason; resolves once
   * the next request is refused on every instance. `404` for a target the
   * caller may not stop, `409` `kill_switch_exists`, `422`
   * `subject_not_found`, `503` `relationships_not_applied` when it is
   * stored but not applied yet.
   */
  readonly create: (
    trigger: IKillSwitchTrigger,
    options?: ICreateKillSwitchArgs,
  ) => Promise<IResult<IVersionedKillSwitch, IApiError>>;
  /** `GET /v1/kill-switches/{id}`: one kill switch with its `ETag`. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<IVersionedKillSwitch, IApiError>>;
  /**
   * `POST /v1/kill-switches/{id}/release`: lifts it with a reason; resolves
   * once it no longer stops its target. `503` leaves it `releasing`;
   * releasing it again queues the deletion again. `409`
   * `kill_switch_released` for one released already.
   */
  readonly release: (
    id: string,
    reason: string,
    options?: IRequestSettings,
  ) => Promise<IResult<IVersionedKillSwitch, IApiError>>;
}
