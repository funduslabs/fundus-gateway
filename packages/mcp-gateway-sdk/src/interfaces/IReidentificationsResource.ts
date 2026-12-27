import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { ICreateReidentificationArgs } from "./ICreateReidentificationArgs.ts";
import type { IReidentification } from "./IReidentification.ts";
import type { IReidentificationDecisionReason } from "./IReidentificationDecisionReason.ts";
import type { IReidentificationFilter } from "./IReidentificationFilter.ts";
import type { IReidentificationRequest } from "./IReidentificationRequest.ts";
import type { IRevealedReidentification } from "./IRevealedReidentification.ts";

/**
 * The tenant's four-eyes re-identifications of pseudonyms in the audit log,
 * `/v1/reidentifications`: every step needs a person with
 * `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`. `list` and
 * `page` take `{ filter?, sort?, pageSize? }`; sort field `createdAt`,
 * newest first by default.
 */
export interface IReidentificationsResource extends IListOperations<
  ISortedListSelection<IReidentificationFilter>,
  IReidentification
> {
  /**
   * `POST /v1/reidentifications`: asks who is behind the pseudonym of the
   * cited records. With an `idempotencyKey`, a retry after a lost answer
   * replays it; without one it is `409` `reidentification_open` while the
   * request waits for its decision, and the request is in the list.
   */
  readonly create: (
    request: IReidentificationRequest,
    options?: ICreateReidentificationArgs,
  ) => Promise<IResult<IReidentification, IApiError>>;
  /** `GET /v1/reidentifications/{id}`: one request, without the identity; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<IReidentification, IApiError>>;
  /** `POST /v1/reidentifications/{id}/approve`: approves it as the second person, with a comment. */
  readonly approve: (
    id: string,
    options: IReidentificationDecisionReason,
  ) => Promise<IResult<IReidentification, IApiError>>;
  /** `POST /v1/reidentifications/{id}/reject`: rejects it as the second person, with a comment. */
  readonly reject: (
    id: string,
    options: IReidentificationDecisionReason,
  ) => Promise<IResult<IReidentification, IApiError>>;
  /** `POST /v1/reidentifications/{id}/reveal`: the requester sees the identity, once; `409` after that. */
  readonly reveal: (
    id: string,
    options?: IRequestSettings,
  ) => Promise<IResult<IRevealedReidentification, IApiError>>;
}
